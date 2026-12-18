import { CategoryCode } from '../../features/admin/books/book.models';

export const CATEGORY_LABELS_EN: Record<CategoryCode, string> = {
  BOARD_BOOK: 'Board Books',
  PICTURE_BOOK: 'Picture Books',
  ENCYCLOPEDIA_SCIENCE: 'Encyclopedia & Science',
  HISTORY: 'History',
  CHAPTER: 'Chapter Books',
  STORY_COLLECTION: 'Story Collections',
  READING_PRACTICE: 'Early Readers',
  COOKING_CRAFT_ACTIVITY: 'Cooking, Crafts & Activity',
  BIBLE: 'Bible & Faith',
};

export const BINDING_LABELS_VI: Record<string, string> = {
  PAPERBACK: 'Bìa mềm',
  HARDCOVER: 'Bìa cứng',
};

export const BINDING_LABELS_EN: Record<string, string> = {
  PAPERBACK: 'Paperback',
  HARDCOVER: 'Hardcover',
};

export const FEATURE_LABELS_EN: Record<string, string> = {
  SOUND: 'Sound',
  FLAP: 'Lift-the-Flap',
  SLIDE: 'Slide & Push',
  POP_UP: 'Pop-up',
  TOUCH: 'Touch & Feel / Peek-through',
  SPIN: 'Spin & Turn',
  SEARCH: 'Look & Find',
  OTHER_INTERACTION: 'Interactive',
};

export const MEDIA_LABELS_EN: Record<string, string> = {
  FRONT: 'Front Cover',
  BACK: 'Back Cover',
  SPINE: 'Spine',
  INSIDE_1: 'Inside 1',
  INSIDE_2: 'Inside 2',
  INSIDE_3: 'Inside 3',
  INSIDE_4: 'Inside 4',
  INSIDE_5: 'Inside 5',
};
