import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FileUpload } from './file-upload';

describe('FileUpload', () => {
  let fixture: ComponentFixture<FileUpload>;
  let component: FileUpload;
  let root: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [FileUpload] });
    fixture = TestBed.createComponent(FileUpload);
    component = fixture.componentInstance;
    root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  function file(name: string, type = 'image/png'): File {
    return new File(['data'], name, { type });
  }

  function dragEvent(type: string, files: File[] = []): DragEvent {
    const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(event, 'dataTransfer', {
      value: { files, dropEffect: 'none' },
    });
    return event;
  }

  it('renders prompt, hint, empty footer text, and disabled clear button by default', () => {
    fixture.componentRef.setInput('prompt', 'Chọn ảnh bill');
    fixture.componentRef.setInput('hint', 'JPG, PNG');
    fixture.detectChanges();

    expect(root.querySelector('.prompt')?.textContent?.trim()).toBe('Chọn ảnh bill');
    expect(root.querySelector('.hint')?.textContent?.trim()).toBe('JPG, PNG');
    expect(root.querySelector('.file-label')?.textContent?.trim()).toBe('Chưa chọn file');
    const clearBtn = root.querySelector('.clear-btn') as HTMLButtonElement;
    expect(clearBtn).not.toBeNull();
    expect(clearBtn.disabled).toBe(true);
  });

  it('emits filesSelected on input change and resets input value', () => {
    const selected: File[][] = [];
    component.filesSelected.subscribe((files) => selected.push(files));

    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    const f1 = file('bill.png');
    Object.defineProperty(input, 'files', { value: [f1], configurable: true });
    input.dispatchEvent(new Event('change'));

    expect(selected).toEqual([[f1]]);
    expect(input.value).toBe('');
  });

  it('handles nested dragenter/dragleave without flickering and drops single or multiple files', () => {
    const selected: File[][] = [];
    component.filesSelected.subscribe((files) => selected.push(files));

    const container = root.querySelector('.upload-container') as HTMLElement;
    container.dispatchEvent(dragEvent('dragenter'));
    container.dispatchEvent(dragEvent('dragenter'));
    fixture.detectChanges();
    expect(container.classList.contains('dragging')).toBe(true);
    expect(root.querySelector('.prompt')?.textContent?.trim()).toBe('Thả file vào đây');

    container.dispatchEvent(dragEvent('dragleave'));
    fixture.detectChanges();
    expect(container.classList.contains('dragging')).toBe(true);

    const f1 = file('one.png');
    const f2 = file('two.png');
    container.dispatchEvent(dragEvent('drop', [f1, f2]));
    fixture.detectChanges();
    expect(container.classList.contains('dragging')).toBe(false);
    expect(selected).toEqual([[f1]]);

    fixture.componentRef.setInput('multiple', true);
    fixture.detectChanges();
    container.dispatchEvent(dragEvent('drop', [f1, f2]));
    expect(selected.at(-1)).toEqual([f1, f2]);
  });

  it('ignores drops and picker clicks when disabled', () => {
    const selected: File[][] = [];
    component.filesSelected.subscribe((files) => selected.push(files));

    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    const clickSpy = vi.spyOn(input, 'click');
    (root.querySelector('.upload-footer') as HTMLElement).click();
    expect(clickSpy).not.toHaveBeenCalled();

    const container = root.querySelector('.upload-container') as HTMLElement;
    container.dispatchEvent(dragEvent('dragenter'));
    container.dispatchEvent(dragEvent('drop', [file('a.png')]));
    fixture.detectChanges();
    expect(container.classList.contains('dragging')).toBe(false);
    expect(selected).toEqual([]);
  });

  it('renders image preview inside upload header with overlay text', () => {
    fixture.componentRef.setInput('previewUrl', 'blob:preview-1');
    fixture.componentRef.setInput('previewAlt', 'Ảnh bill đã chọn');
    fixture.detectChanges();

    const img = root.querySelector('.upload-header img.preview-img') as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe('blob:preview-1');
    expect(img.getAttribute('alt')).toBe('Ảnh bill đã chọn');
    expect(root.querySelector('.cloud-icon')).toBeNull();

    const container = root.querySelector('.upload-container') as HTMLElement;
    container.dispatchEvent(dragEvent('dragenter'));
    fixture.detectChanges();
    expect(root.querySelector('.preview-overlay')?.textContent?.trim()).toBe('Thả để thay ảnh');
  });

  it('emits cleared on trash button click without triggering file picker', () => {
    let clearedCount = 0;
    component.cleared.subscribe(() => clearedCount++);
    fixture.componentRef.setInput('fileName', 'bill.png');
    fixture.detectChanges();

    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    const clickSpy = vi.spyOn(input, 'click');
    const clearBtn = root.querySelector('.clear-btn') as HTMLButtonElement;
    expect(clearBtn.disabled).toBe(false);

    clearBtn.click();
    expect(clearedCount).toBe(1);
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it('hides clear button when clearable is false and displays footerText', () => {
    fixture.componentRef.setInput('clearable', false);
    fixture.componentRef.setInput('footerText', 'Đã có 3 / 8 ảnh');
    fixture.detectChanges();

    expect(root.querySelector('.clear-btn')).toBeNull();
    expect(root.querySelector('.file-label')?.textContent?.trim()).toBe('Đã có 3 / 8 ảnh');
  });
});
