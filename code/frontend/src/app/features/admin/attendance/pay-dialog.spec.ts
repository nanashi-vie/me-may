import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { beforeAll, expect, it, vi } from 'vitest';
import { Confirm } from '../../../shared/confirm/confirm';
import { Toast } from '../../../shared/toast/toast';
import { AttendanceApi, PayMonthData, PayRow } from './attendance-api';
import { PayDialog } from './pay-dialog';

const TODAY = '2026-12-30';

beforeAll(() => {
  // jsdom has no modal dialogs. Always assign: another spec in the same worker may have left an empty stub.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false; };
});

const an: PayRow = { employeeId: 1, code: 'EMP-001', name: 'An', hourlyRateVnd: 25_000, rateFrom: '2026-11', bonuses: [], version: 0 };
const binh: PayRow = {
  employeeId: 2, code: 'EMP-002', name: 'Bình', hourlyRateVnd: 30_000, rateFrom: null,
  bonuses: [{ label: 'Xăng xe', amountVnd: 100_000 }], version: 3,
};
const data = (month: string, rows = [an, binh]): PayMonthData => ({ month, from: '', to: '', rows });
const refusal = (status: number, error: string) => new HttpErrorResponse({ status, error: { error } });

async function setup(stay = false) {
  const api = {
    payMonth: vi.fn(async (month: string) => data(month)),
    savePay: vi.fn(async (_month: string, id: number, input: { hourlyRateVnd: number; bonuses: PayRow['bonuses']; version: number }): Promise<PayRow> =>
      ({ ...(id === 1 ? an : binh), ...input, rateFrom: null, version: input.version + 1 })),
  };
  const ask = vi.fn(async () => !stay);
  TestBed.configureTestingModule({
    providers: [{ provide: AttendanceApi, useValue: api }, { provide: Confirm, useValue: { ask } }],
  });
  const toast = TestBed.inject(Toast);
  const show = vi.spyOn(toast, 'show');
  const error = vi.spyOn(toast, 'error');
  const fixture = TestBed.createComponent(PayDialog);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  const component = fixture.componentInstance;
  const locked = vi.fn();
  component.locked.subscribe(locked);
  const settle = async () => {
    for (let i = 0; i < 3; i++) { await fixture.whenStable(); fixture.detectChanges(); }
  };
  const root: HTMLElement = fixture.nativeElement;
  const dialog = root.querySelector('dialog')!;
  const input = (name: string) => root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  const inputs = (prefix: string) => [...root.querySelectorAll<HTMLInputElement>(`input[name^="${prefix}"]`)];
  const type = async (field: HTMLInputElement, value: string) => {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  };
  const button = (text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const press = async (text: string) => { button(text).click(); await settle(); };
  const person = () => root.querySelector('select')!;
  const choose = async (id: string) => {
    person().value = id;
    person().dispatchEvent(new Event('change'));
    await settle();
  };
  const open = async (employeeId: number | null = null) => { component.open(TODAY, employeeId); await settle(); };
  return { api, ask, show, error, component, locked, settle, root, dialog, input, inputs, type, button, press, person, choose, open };
}

it('opens on the pay month the Excel dialog would pick, for the open tab', async () => {
  const { api, component, dialog, root, open, person, input, inputs } = await setup();
  await open(2);
  expect(dialog.open).toBe(true);
  expect(api.payMonth).toHaveBeenCalledTimes(1);
  expect(api.payMonth).toHaveBeenCalledWith('2026-12');
  const presets = [...root.querySelectorAll('[aria-label="Tháng công"] button')];
  expect(presets.map((b) => b.textContent?.trim())).toEqual([
    'Tháng này · 11/12 – 10/01', 'Tháng trước · 11/11 – 10/12', 'Tháng trước nữa · 11/10 – 10/11',
  ]);
  expect(presets.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
  expect(person().value).toBe('2');
  expect(input('rate').value).toBe('30.000');
  expect(inputs('label').map((field) => field.value)).toEqual(['Xăng xe']);
  expect(inputs('amount').map((field) => field.value)).toEqual(['100.000']);
  component.dismiss();
  await open(null);
  expect(person().value).toBe('1');
});

it('prefills the earlier rate with its source and leaves bonuses empty', async () => {
  const { ask, dialog, root, open, input, inputs, type, press } = await setup();
  await open(1);
  expect(input('rate').value).toBe('25.000');
  expect(root.textContent).toContain('Lấy từ tháng công 11/10 – 10/11');
  expect(inputs('label')).toHaveLength(0);
  await type(input('rate'), '26000');
  expect(root.textContent).not.toContain('Lấy từ tháng công');
  await type(input('rate'), '25000');
  await press('Hủy');
  expect(ask).not.toHaveBeenCalled();
  expect(dialog.open).toBe(false);
});

it('saves the rate and the bonuses, stays open and sends the new version next time', async () => {
  const { api, show, dialog, open, inputs, type, press } = await setup();
  await open(1);
  await press('+ Thêm khoản');
  await press('+ Thêm khoản');
  await type(inputs('label')[0], ' Xăng xe ');
  await type(inputs('amount')[0], '100000');
  await press('Lưu');
  expect(api.savePay).toHaveBeenLastCalledWith('2026-12', 1, {
    hourlyRateVnd: 25_000, bonuses: [{ label: 'Xăng xe', amountVnd: 100_000 }], version: 0,
  });
  expect(show).toHaveBeenCalledWith('Đã lưu lương của An, tháng công 11/11 – 10/12.');
  expect(dialog.open).toBe(true);
  expect(inputs('label')).toHaveLength(1);
  await press('Lưu');
  expect(api.savePay.mock.lastCall?.[2].version).toBe(1);
});

it('removes a bonus and stops at 20', async () => {
  const { root, open, button, press, inputs } = await setup();
  await open(2);
  root.querySelector<HTMLButtonElement>('button[aria-label="Xóa khoản Xăng xe"]')!.click();
  for (let i = 0; i < 20; i++) await press('+ Thêm khoản');
  expect(inputs('label')).toHaveLength(20);
  expect(button('+ Thêm khoản')).toBeUndefined();
});

it('names what is missing in a red toast and sends nothing', async () => {
  const { api, error, open, input, inputs, type, press } = await setup();
  await open(1);
  await type(input('rate'), '');
  await press('Lưu');
  expect(error).toHaveBeenLastCalledWith('Nhập lương giờ từ 1đ đến 10.000.000đ.');
  expect(document.activeElement).toBe(input('rate'));
  await type(input('rate'), '10000001');
  await press('Lưu');
  expect(error).toHaveBeenCalledTimes(2);

  await type(input('rate'), '25000');
  await press('+ Thêm khoản');
  await type(inputs('label')[0], 'Xăng xe');
  await press('Lưu');
  expect(error).toHaveBeenLastCalledWith('Nhập đủ tên và số tiền của từng khoản thưởng.');
  expect(document.activeElement).toBe(inputs('amount')[0]);
  await type(inputs('label')[0], '  ');
  await type(inputs('amount')[0], '100000');
  await press('Lưu');
  await type(inputs('amount')[0], '100k');
  await press('Lưu');
  expect(error).toHaveBeenCalledTimes(5);
  expect(document.activeElement).toBe(inputs('label')[0]);
  expect(api.savePay).not.toHaveBeenCalled();
});

it('keeps the same person when the owner stays', async () => {
  const { api, ask, dialog, open, input, type, person, choose, press } = await setup(true);
  await open(1);
  await type(input('rate'), '27000');
  await choose('2');
  expect(ask).toHaveBeenCalledWith(expect.objectContaining({ text: 'Lương và thưởng của An chưa được lưu.' }));
  expect(person().value).toBe('1');
  expect(input('rate').value).toBe('27.000');
  await press('Tháng này · 11/12 – 10/01');
  expect(api.payMonth).toHaveBeenCalledTimes(1);
  await press('Hủy');
  expect(dialog.open).toBe(true);
  await press('Lưu');
  expect(api.savePay.mock.lastCall?.[1]).toBe(1);
});

it('drops the typing for another person once the owner agrees', async () => {
  const { open, input, type, person, choose } = await setup();
  await open(1);
  await type(input('rate'), 'abc');
  await choose('2');
  expect(person().value).toBe('2');
  expect(input('rate').value).toBe('30.000');
  await choose('1');
  expect(input('rate').value).toBe('25.000');
});

it('asks for a person when the pay month does not list the open one', async () => {
  const { api, error, component, root, button, open, person, choose, input, settle } = await setup();
  api.payMonth.mockImplementation(async (month) => data(month, month === '2026-12' ? [an] : [an, binh]));
  await open(2);
  expect(person().value).toBe('');
  expect(person().selectedOptions[0].textContent?.trim()).toBe('Chọn nhân viên');
  expect(input('rate')).toBeNull();
  expect(button('Lưu').disabled).toBe(true);
  expect(error).toHaveBeenLastCalledWith('Nhân viên này không có ca, lịch hay thưởng trong tháng công 11/11 – 10/12. Chọn tháng khác hoặc người khác.');

  root.querySelector<HTMLButtonElement>('[aria-label="Tháng công"] button')!.click();
  await settle();
  expect(person().value).toBe('2');
  expect(input('rate').value).toBe('30.000');

  component.dismiss();
  await open(2);
  await choose('1');
  expect(input('rate').value).toBe('25.000');
  expect(person().value).toBe('1');
  expect(person().textContent).not.toContain('Chọn nhân viên');
});

it('shows an empty rate for someone without one, whatever was typed before', async () => {
  const { api, open, input, type, choose } = await setup();
  api.payMonth.mockResolvedValue(data('2026-12', [{ ...an, hourlyRateVnd: null, rateFrom: null }, { ...binh, hourlyRateVnd: null, bonuses: [], version: 0 }]));
  await open(1);
  await type(input('rate'), 'abc');
  await choose('2');
  expect(input('rate').value).toBe('');
});

it('ignores a slow answer of another pay month', async () => {
  const { api, open, input, press } = await setup();
  let answerFirst: (value: PayMonthData) => void = () => undefined;
  api.payMonth.mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }));
  await open(1);
  api.payMonth.mockResolvedValueOnce(data('2027-01', [{ ...an, hourlyRateVnd: 40_000 }]));
  await press('Tháng này · 11/12 – 10/01');
  expect(api.payMonth).toHaveBeenLastCalledWith('2027-01');
  answerFirst(data('2026-12'));
  await press('Lưu');
  expect(input('rate').value).toBe('40.000');
  expect(api.savePay.mock.lastCall?.slice(0, 2)).toEqual(['2027-01', 1]);
});

it('closes at once when the page locks during a save', async () => {
  const { api, component, show, error, dialog, root, open, input, type, press, settle } = await setup();
  let finish: (row: PayRow) => void = () => undefined;
  api.savePay.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  await open(1);
  await type(input('rate'), '27000');
  await press('Lưu');
  expect(input('rate').disabled).toBe(true);
  component.dismiss();
  dialog.dispatchEvent(new Event('close'));
  await settle();
  finish(an);
  await settle();
  expect(dialog.open).toBe(false);
  expect(show).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
  expect(root.querySelector('input')).toBeNull();
  expect(root.textContent).not.toContain('An');
});

it('comes back when Escape closes it natively with something unsaved', async () => {
  const { ask, dialog, open, input, type, settle } = await setup(true);
  await open(1);
  await type(input('rate'), '27000');
  dialog.dispatchEvent(new Event('cancel'));
  dialog.open = false;
  dialog.dispatchEvent(new Event('close'));
  await settle();
  expect(dialog.open).toBe(true);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(input('rate').value).toBe('27.000');
});

it('loads the newer version after a conflict', async () => {
  const { api, error, open, input, type, press } = await setup();
  await open(1);
  await type(input('rate'), '27000');
  api.savePay.mockRejectedValueOnce(refusal(409, 'version_conflict'));
  api.payMonth.mockResolvedValueOnce(data('2026-12', [{ ...an, hourlyRateVnd: 28_000, rateFrom: null, version: 5 }, binh]));
  await press('Lưu');
  expect(error).toHaveBeenCalledWith('Lương của An vừa được sửa ở nơi khác. Đã tải bản mới, kiểm tra rồi lưu lại.');
  expect(input('rate').value).toBe('28.000');
  await press('Lưu');
  expect(api.savePay.mock.lastCall?.[2]).toEqual({ hourlyRateVnd: 28_000, bonuses: [], version: 5 });
});

it('keeps the typing after a failed save and offers a retry after a failed load', async () => {
  const { api, error, root, open, input, type, press } = await setup();
  api.payMonth.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
  await open(1);
  expect(root.textContent).toContain('Không tải được lương.');
  await press('Thử lại');
  await type(input('rate'), '27000');
  api.savePay.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
  await press('Lưu');
  expect(error).toHaveBeenCalledWith('Không thể thực hiện yêu cầu. Vui lòng thử lại.');
  expect(input('rate').value).toBe('27.000');
  expect(input('rate').disabled).toBe(false);
});

it('hands a lapsed unlock to the page', async () => {
  const { api, locked, dialog, open, press } = await setup();
  await open(1);
  api.savePay.mockRejectedValueOnce(refusal(423, 'owner_locked'));
  await press('Lưu');
  expect(locked).toHaveBeenCalledWith('Cần nhập PIN chủ tiệm để tiếp tục.');
  expect(dialog.open).toBe(false);
  api.payMonth.mockRejectedValueOnce(refusal(423, 'owner_locked'));
  await open(1);
  expect(locked).toHaveBeenCalledTimes(2);
  expect(dialog.open).toBe(false);
});

it('shows its messages above the dialog', async () => {
  const { dialog, open, input, type, press } = await setup();
  await open(1);
  await type(input('rate'), '');
  await press('Lưu');
  expect(dialog.querySelector('app-toast-host')?.textContent).toContain('Nhập lương giờ từ 1đ đến 10.000.000đ.');
});
