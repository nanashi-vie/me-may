import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { beforeAll, expect, it, vi } from 'vitest';
import { AttendanceApi, ShiftView } from './attendance-api';
import { ShiftEditDialog } from './shift-edit-dialog';

beforeAll(() => {
  // jsdom has no modal dialogs. Always assign: another spec in the same worker may have left an empty stub.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false; };
});

const closed: ShiftView = {
  id: 7, startedAt: '2026-12-01T01:31:00Z', endedAt: '2026-12-01T10:02:00Z', minutes: 511, status: 'COMPLETED',
  outOfSchedule: false, edited: false, lastEdit: null, version: 3,
};
const open: ShiftView = { ...closed, endedAt: null, minutes: null, status: 'WORKING' };

async function setup(editShift = vi.fn(async () => closed)) {
  TestBed.configureTestingModule({ providers: [{ provide: AttendanceApi, useValue: { editShift } }] });
  const fixture = TestBed.createComponent(ShiftEditDialog);
  fixture.detectChanges();
  const component = fixture.componentInstance;
  const saved = vi.fn();
  component.saved.subscribe(saved);
  const element: HTMLElement = fixture.nativeElement;
  const render = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  return { component, editShift, saved, element, render };
}

it('opens with Vietnam times and requires a reason', async () => {
  const { component, editShift, element, render } = await setup();
  component.open(closed);
  await render();
  expect(element.querySelector('dialog')?.open).toBe(true);
  expect(component.startedAt).toBe('2026-12-01T08:31:00');
  expect(component.endedAt).toBe('2026-12-01T17:02:00');
  expect(element.querySelector('textarea')?.getAttribute('maxlength')).toBe('500');

  component.reason = '   ';
  await component.save();
  await render();
  expect(editShift).not.toHaveBeenCalled();
  expect(element.querySelector('[role="alert"]')?.textContent).toContain('Nhập lý do sửa ca.');
});

it('does not let a closed shift lose its end time', async () => {
  const { component, editShift, element, render } = await setup();
  component.open(closed);
  component.endedAt = '';
  component.reason = 'Quên bấm';
  await component.save();
  await render();
  expect(editShift).not.toHaveBeenCalled();
  expect(element.querySelector('[role="alert"]')?.textContent).toContain('Ca đã kết thúc phải có giờ ra.');
});

it('sends +07:00 times, the reason and the shift version, then closes', async () => {
  const { component, editShift, saved, element, render } = await setup();
  component.open(open);
  await render();
  component.startedAt = '2026-12-01T08:30';
  component.reason = ' Quên bấm vào ca ';
  await component.save();
  expect(editShift).toHaveBeenCalledWith(7, {
    startedAt: '2026-12-01T08:30:00+07:00', endedAt: null, reason: 'Quên bấm vào ca', version: 3,
  });
  expect(saved).toHaveBeenCalledWith(closed);
  await render();
  expect(element.querySelector('dialog')?.open).toBe(false);
});

it('shows a 409 inside the dialog and keeps it open', async () => {
  const editShift = vi.fn(async () => {
    throw new HttpErrorResponse({ status: 409, error: { error: 'shift_overlap' } });
  });
  const { component, saved, element, render } = await setup(editShift);
  component.open(closed);
  component.reason = 'Sửa giờ ra';
  await component.save();
  await render();
  expect(saved).not.toHaveBeenCalled();
  expect(element.querySelector('dialog')?.open).toBe(true);
  expect(element.querySelector('dialog [role="alert"]')?.textContent).toContain('Giờ ca bị chồng lên ca khác của nhân viên này.');
});

it('ignores Escape while saving', async () => {
  let finish: (value: ShiftView) => void = () => undefined;
  const editShift = vi.fn(() => new Promise<ShiftView>((resolve) => { finish = resolve; }));
  const { component, element, render } = await setup(editShift);
  component.open(closed);
  component.reason = 'Sửa';
  const saving = component.save();
  const dialog = element.querySelector('dialog')!;
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  await render();
  expect(dialog.open).toBe(true);
  dialog.open = false; // Chrome closes on a second Escape without asking
  dialog.dispatchEvent(new Event('close'));
  expect(dialog.open).toBe(true);
  finish(closed);
  await saving;
  expect(dialog.open).toBe(false);
});

it('keeps the original instants for fields the owner did not change', async () => {
  const precise: ShiftView = { ...closed, startedAt: '2026-12-01T01:31:07.456Z', endedAt: '2026-12-01T10:02:09.789Z' };
  const { component, editShift, render } = await setup();
  component.open(precise);
  await render();
  component.endedAt = '2026-12-01T17:30:00';
  component.reason = 'Sửa giờ ra';
  await component.save();
  expect(editShift).toHaveBeenCalledWith(7, {
    startedAt: '2026-12-01T01:31:07.456Z', endedAt: '2026-12-01T17:30:00+07:00', reason: 'Sửa giờ ra', version: 3,
  });
});
