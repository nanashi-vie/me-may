import {
  afterNextRender,
  Component,
  ElementRef,
  HostListener,
  inject,
  Injector,
  input,
  output,
  signal,
} from '@angular/core';
import { DatePreset } from '../../../../shared/date-presets/date-presets';
import { OrderDateField } from '../order-models';

interface DateOption {
  field: OrderDateField;
  label: string;
}

const DATE_OPTIONS: readonly DateOption[] = [
  { field: 'CREATED', label: 'Tạo đơn' },
  { field: 'SOLD', label: 'Thêm sách' },
  { field: 'COMPLETED', label: 'Bàn giao' },
];

/** Quick-day pill that opens its Created/Handover menu on hover, click, or keyboard. */
@Component({
  selector: 'app-order-day-preset',
  templateUrl: './order-day-preset.html',
  styleUrl: './order-day-preset.scss',
})
export class OrderDayPreset {
  readonly preset = input.required<DatePreset>();
  readonly activeField = input<OrderDateField | null>(null);
  readonly pick = output<OrderDateField>();
  readonly clear = output<void>();
  readonly open = signal(false);
  readonly options = DATE_OPTIONS;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private openedByHover = false;

  fieldLabel(field: OrderDateField): string {
    return DATE_OPTIONS.find((o) => o.field === field)?.label ?? '';
  }

  onEnter() {
    this.open.set(true);
    this.openedByHover = true;
  }

  onLeave() {
    this.open.set(false);
    this.openedByHover = false;
  }

  onFocusOut(event: FocusEvent) {
    const related = event.relatedTarget as Node | null;
    if (this.open() && related && !this.host.nativeElement.contains(related)) {
      this.open.set(false);
      this.openedByHover = false;
    }
  }

  toggle() {
    if (this.open() && this.openedByHover) {
      this.openedByHover = false;
      this.focusItem(0, true);
      return;
    }
    const next = !this.open();
    this.open.set(next);
    this.openedByHover = false;
    if (next) this.focusItem(0, true);
  }

  choose(field: OrderDateField) {
    this.open.set(false);
    this.openedByHover = false;
    this.pick.emit(field);
  }

  clearPreset() {
    this.open.set(false);
    this.openedByHover = false;
    this.clear.emit();
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && this.open()) {
      event.preventDefault();
      this.close(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (!this.open()) {
        this.open.set(true);
        this.openedByHover = false;
        this.focusItem(step > 0 ? 0 : this.options.length - 1, false);
        return;
      }
      const items = this.items();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
      items[next]?.focus();
    }
  }

  @HostListener('document:click', ['$event'])
  outside(event: MouseEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
      this.openedByHover = false;
    }
  }

  private close(refocus: boolean) {
    this.open.set(false);
    this.openedByHover = false;
    if (refocus) (this.host.nativeElement.querySelector('.day-trigger') as HTMLButtonElement | null)?.focus();
  }

  private focusItem(fallbackIndex: number, preferActive: boolean) {
    afterNextRender(
      () => {
        const items = this.items();
        const active = preferActive
          ? items.find((b) => b.getAttribute('aria-checked') === 'true')
          : undefined;
        (active ?? items[fallbackIndex])?.focus();
      },
      { injector: this.injector },
    );
  }

  private items() {
    return Array.from(this.host.nativeElement.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
  }
}
