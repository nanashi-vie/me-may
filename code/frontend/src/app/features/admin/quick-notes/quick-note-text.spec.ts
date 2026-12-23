import { describe, expect, it } from 'vitest';
import { CustomerSummary } from '../customers/customer-models';
import { QuickNote } from './quick-note-models';
import {
  channelOf, insertMention, mentionLabel, mentionQuery, noteInitial, noteTone, remaining, splitMention,
} from './quick-note-text';

const customer = (over: Partial<CustomerSummary>): CustomerSummary => ({
  id: '12', customerCode: 'KH-000012', fullName: 'Phạm Lan', phone: null, defaultAddress: null, status: 'ACTIVE',
  version: 0, createdAt: '2026-12-22T00:00:00Z', zaloName: null, tiktokId: null, threadsId: null, facebookName: null,
  instagramId: null, ...over,
});
const note = (text: string, label?: string, customerId: string | null = '12'): QuickNote => ({
  id: '1', text, mention: label ? { customerId, label } : null, expiresAt: '', contentUpdatedAt: '', version: 0,
});

describe('names in a tag', () => {
  it('follows the channel order of the order page, without @', () => {
    expect(channelOf(customer({ tiktokId: '@leo', zaloName: 'Lan' }))).toEqual({ type: 'TIKTOK', value: 'leo' });
    expect(channelOf(customer({ zaloName: 'Lan', threadsId: 'th' }))).toEqual({ type: 'THREADS', value: 'th' });
    expect(channelOf(customer({ zaloName: 'Lan', facebookName: 'FB' }))).toEqual({ type: 'ZALO', value: 'Lan' });
    expect(channelOf(customer({ facebookName: 'Hương Thi', instagramId: 'ig' }))).toEqual({ type: 'FACEBOOK', value: 'Hương Thi' });
    expect(channelOf(customer({ instagramId: '@ig' }))).toEqual({ type: 'INSTAGRAM', value: 'ig' });
    expect(channelOf(customer({ tiktokId: ' @ ', threadsId: 't' }))).toEqual({ type: 'THREADS', value: 't' });
    expect(channelOf(customer({}))).toBeNull();
  });
  it('falls back to the customer name', () => {
    expect(mentionLabel(customer({ tiktokId: 'leo' }))).toBe('leo');
    expect(mentionLabel(customer({ fullName: ' Phạm Lan ' }))).toBe('Phạm Lan');
    expect(mentionLabel(customer({ fullName: '@leo.shop' }))).toBe('leo.shop');
  });
});

describe('typing a tag', () => {
  it.each([
    ['@le', 3, { start: 0, query: 'le' }],
    ['gọi @lan ph', 11, { start: 4, query: 'lan ph' }],
    ['dòng\n@lan', 9, { start: 5, query: 'lan' }],
    ['@leo mai', 3, { start: 0, query: 'le' }],
    ['a@b', 3, null],
    ['@', 1, null],
    ['@ lan', 5, null],
    ['@a\nb', 4, null],
    ['@' + 'x'.repeat(31), 32, null],
    ['không có', 5, null],
  ])('%j at %i', (text, caret, expected) => expect(mentionQuery(text, caret)).toEqual(expected));

  it('puts the name in and leaves the caret after one space', () => {
    expect(insertMention('gọi @le nhé', 4, 7, 'Leo')).toEqual({ text: 'gọi @Leo nhé', caret: 9 });
    expect(insertMention('@le', 0, 3, 'Leo')).toEqual({ text: '@Leo ', caret: 5 });
    expect(insertMention('@le\nmai', 0, 3, 'Leo')).toEqual({ text: '@Leo \nmai', caret: 5 });
  });
});

describe('showing a tag', () => {
  it('finds the whole name only', () => {
    expect(splitMention('@Leona và @Leo nhé', 'Leo')).toEqual({ before: '@Leona và ', tag: '@Leo', after: ' nhé' });
    expect(splitMention('@Leona', 'Leo')).toEqual({ before: '@Leona', tag: '', after: '' });
    expect(splitMention('@Lan Phạm, mai', 'Lan Phạm')).toEqual({ before: '', tag: '@Lan Phạm', after: ', mai' });
    expect(splitMention('hẹn @Leo', 'Leo')).toEqual({ before: 'hẹn ', tag: '@Leo', after: '' });
    // A decomposed accent still belongs to the letter before it.
    expect(splitMention('@Le\u0301', 'Le').tag).toBe('');
    // "leo.shop" is another account, while a full stop or dots end a sentence.
    for (const other of ['@Leo.shop', '@Leo-2', '@Leo_x']) expect(splitMention(other, 'Leo').tag, other).toBe('');
    for (const same of ['@Leo.', '@Leo. Mai', '@Leo...mai', '@Leo - mai', '@Leo,mai']) expect(splitMention(same, 'Leo').tag, same).toBe('@Leo');
    expect(splitMention('chỉ chữ', null)).toEqual({ before: 'chỉ chữ', tag: '', after: '' });
  });
  it('names a circle by the tag, else by the first letter or digit', () => {
    expect(noteInitial(note('hẹn @leo', 'leo'))).toBe('L');
    expect(noteInitial(note('  ⭐ đóng gói'))).toBe('Đ');
    expect(noteInitial(note('16h ship'))).toBe('1');
    expect(noteInitial(note('⭐'))).toBe('');
  });
  it('gives one customer one tone, and none without a customer', () => {
    expect(noteTone(note('@Leo', 'Leo', '14'))).toBe(2);
    expect(noteTone(note('@Leo', 'Leo', null))).toBeNull();
    expect(noteTone(note('chữ'))).toBeNull();
  });
});

const MIN = 60_000, HOUR = 60 * MIN;
it.each([
  [30_000, 'còn 1 phút'], [59 * MIN, 'còn 59 phút'], [HOUR, 'còn 1 tiếng'], [8 * HOUR + 10 * MIN, 'còn 9 tiếng'],
  [23 * HOUR, 'còn 23 tiếng'], [23 * HOUR + 30 * MIN, 'còn 1 ngày'], [24 * HOUR - MIN, 'còn 1 ngày'], [24 * HOUR, 'còn 1 ngày'],
  // The clock here may be up to a minute behind: a new 12-hour note is not 13 hours away.
  [12 * HOUR + 50_000, 'còn 12 tiếng'], [HOUR + 50_000, 'còn 1 tiếng'], [24 * HOUR + 50_000, 'còn 1 ngày'],
  [71.9 * HOUR, 'còn 3 ngày'], [-5, 'còn 1 phút'],
])('%d ms left reads %s', (ms, text) => expect(remaining(ms)).toBe(text));
