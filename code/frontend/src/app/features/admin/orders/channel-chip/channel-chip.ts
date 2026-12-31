import { Component, input } from '@angular/core';
import { CHANNEL_LABELS, OrderSummary } from '../order-models';

/** One social account of a customer, in the colour of its network. */
@Component({
  selector: 'app-channel-chip',
  template: '{{ labels[channel().type] }} · {{ channel().value }}',
  styleUrl: './channel-chip.scss',
  host: { class: 'channel-chip', '[attr.data-channel]': 'channel().type' },
})
export class ChannelChip {
  readonly channel = input.required<NonNullable<OrderSummary['customerChannel']>>();
  readonly labels = CHANNEL_LABELS;
}
