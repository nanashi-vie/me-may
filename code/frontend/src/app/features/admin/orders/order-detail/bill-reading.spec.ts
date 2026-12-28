import { Subject } from 'rxjs';
import { BillAmount } from '../order-models';
import { BillReading } from './bill-reading';

const bill = (name: string) => new File(['x'], name, { type: 'image/png' });
const READ: BillAmount = { status: 'READ', amount: 250000 };

describe('BillReading', () => {
  function setup(amount: number | null = null) {
    // refused: the field holds text that is no amount, such as "300,000", so it has no number and is not empty either.
    const field = { amount, refused: false };
    const answers = new Map<string, Subject<BillAmount>>();
    const reading = new BillReading(
      (proof) => {
        const answer = new Subject<BillAmount>();
        answers.set(proof.name, answer);
        return answer;
      },
      { blank: () => field.amount === null && !field.refused, get: () => field.amount, set: (value) => (field.amount = value) },
    );
    /** What the owner sees. */
    const seen = () => ({
      amount: field.amount,
      busy: reading.busy(),
      failure: reading.failure(),
      offered: reading.offered(),
      filled: reading.filled(),
    });
    const type = (value: number | null) => {
      field.amount = value;
      reading.typed(value);
    };
    return { reading, field, seen, type, answer: (name: string, value: BillAmount) => answers.get(name)!.next(value), answers };
  }
  const quiet = { busy: false, failure: '', offered: null, filled: null };

  it('fills an empty field and tags it', () => {
    const { reading, seen, answer } = setup();
    reading.start(bill('a'));
    expect(seen()).toEqual({ ...quiet, amount: null, busy: true });
    answer('a', READ);
    expect(seen()).toEqual({ ...quiet, amount: 250000, filled: 250000 });
  });

  it('says nothing when the owner typed the same number', () => {
    const { reading, seen, answer } = setup(250000);
    reading.start(bill('a'));
    answer('a', READ);
    expect(seen()).toEqual({ ...quiet, amount: 250000 });
  });

  it('offers the number when the owner typed another one, until both are the same', () => {
    const { reading, seen, type, answer } = setup(25);
    reading.start(bill('a'));
    answer('a', READ);
    expect(seen()).toEqual({ ...quiet, amount: 25, offered: 250000 });
    type(25000);
    expect(seen()).toEqual({ ...quiet, amount: 25000, offered: 250000 });
    type(250000);
    expect(seen()).toEqual({ ...quiet, amount: 250000 });
  });

  it('offers the number again when typing goes on past it', () => {
    for (const before of [25, 250000]) {
      const { reading, seen, type, answer } = setup(before);
      reading.start(bill('a'));
      answer('a', READ);
      type(250000);
      expect(seen().offered).toBe(null);
      type(2500000);
      expect(seen()).toEqual({ ...quiet, amount: 2500000, offered: 250000 });
      reading.reset();
      type(25000000);
      expect(seen()).toEqual({ ...quiet, amount: 25000000 });
    }
  });

  it('offers the number beside text that is no amount yet, instead of replacing it', () => {
    const { reading, field, seen, answer } = setup();
    field.refused = true;
    reading.start(bill('a'));
    answer('a', READ);
    expect(seen()).toEqual({ ...quiet, amount: null, offered: 250000 });
  });

  it('puts the offered number in and tags it', () => {
    const { reading, seen, type, answer } = setup(25);
    reading.start(bill('a'));
    answer('a', READ);
    reading.use();
    expect(seen()).toEqual({ ...quiet, amount: 250000, filled: 250000 });
    type(260000);
    expect(seen()).toEqual({ ...quiet, amount: 260000 });
  });

  it('drops the tag once the owner edits, and then keeps the number', () => {
    const { reading, seen, type, answer } = setup();
    reading.start(bill('a'));
    answer('a', READ);
    type(260000);
    expect(seen()).toEqual({ ...quiet, amount: 260000 });
    reading.reset();
    expect(seen()).toEqual({ ...quiet, amount: 260000 });
  });

  it('clears a tagged number, the offer and the failure on reset', () => {
    const { reading, seen, type, answer } = setup();
    reading.start(bill('a'));
    answer('a', READ);
    reading.reset();
    expect(seen()).toEqual({ ...quiet, amount: null });
    type(25);
    reading.start(bill('b'));
    answer('b', READ);
    reading.reset();
    expect(seen()).toEqual({ ...quiet, amount: 25 });
    reading.start(bill('c'));
    answer('c', { status: 'UNREADABLE' });
    reading.reset();
    expect(seen()).toEqual({ ...quiet, amount: 25 });
  });

  it('ignores the answer for the first receipt after a second', () => {
    const { reading, seen, answer } = setup();
    reading.start(bill('a'));
    reading.reset();
    reading.start(bill('b'));
    answer('a', READ);
    expect(seen()).toEqual({ ...quiet, amount: null, busy: true });
    answer('b', { status: 'READ', amount: 90000 });
    expect(seen()).toEqual({ ...quiet, amount: 90000, filled: 90000 });
  });

  it('keeps the field after stop', () => {
    const { reading, seen, answer } = setup();
    reading.start(bill('a'));
    reading.stop();
    answer('a', READ);
    expect(seen()).toEqual({ ...quiet, amount: null });
  });

  it('tells why it did not read, and nothing when the reading is off', () => {
    const failures = { UNREADABLE: 'unread', UNAVAILABLE: 'unread', LIMIT: 'limit', OFF: '' } as const;
    for (const [status, failure] of Object.entries(failures)) {
      const { reading, seen, answer } = setup();
      reading.start(bill('a'));
      answer('a', { status: status as BillAmount['status'] });
      expect(seen()).toEqual({ ...quiet, amount: null, failure });
    }
    const { reading, seen, answers } = setup();
    reading.start(bill('a'));
    answers.get('a')!.error(new Error('500'));
    expect(seen()).toEqual({ ...quiet, amount: null, failure: 'unread' });
  });

  it('gives up after 15 seconds, and only then', () => {
    vi.useFakeTimers();
    try {
      const { reading, seen, answer } = setup();
      reading.start(bill('a'));
      vi.advanceTimersByTime(14_900);
      expect(seen().busy).toBe(true);
      vi.advanceTimersByTime(200);
      expect(seen()).toEqual({ ...quiet, amount: null, failure: 'unread' });
      reading.start(bill('b'));
      answer('b', READ);
      vi.advanceTimersByTime(60_000);
      expect(seen()).toEqual({ ...quiet, amount: 250000, filled: 250000 });
    } finally {
      vi.useRealTimers();
    }
  });
});
