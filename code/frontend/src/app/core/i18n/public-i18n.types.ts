export type UiLang = 'vi' | 'en-US';
export const UI_LANG_KEY = 'memay.uiLang.v1';

export type DeepString<T> = {
  readonly [K in keyof T]: T[K] extends readonly string[]
    ? readonly string[]
    : T[K] extends string
      ? string
      : DeepString<T[K]>;
};
