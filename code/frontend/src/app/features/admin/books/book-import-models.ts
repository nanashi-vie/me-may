import { BookWrite, Taxonomy } from './book.models';
export interface ImportIssue {sheet:string|null;row:number|null;column:string;code:string;message:string;}
export type ImportWrite=Omit<BookWrite,'variants'> & {variants:{id:string|null;name:string|null;stock:number|null}[]};
/** `collectionSlugs` is kept for API compatibility and ignored: collections are retired. */
export interface ImportGroup {key:string;write:ImportWrite;collectionSlugs:string[];rows:number[];unitPricePerKgVnd?:number|null;}
export interface V5Change {column:string;before:string;after:string;}
export interface V5Item {kind:'NEW'|'UPDATE'|'UNCHANGED';row:number;bookId:string|null;bookCode:string|null;title:string|null;published:boolean;changes:V5Change[];warnings:string[];}
export interface ImportDocument {groups:ImportGroup[];issues:ImportIssue[];totalIssues:number;rowCount:number;fingerprint:string|null;schemaVersion?:number;items?:V5Item[]|null;}
export interface ImportedBook {groupKey:string;purged?:boolean;id:string;bookCode:string;title:string;action?:'UPDATE'|'CREATE';}
export interface ImportReceipt {id:string;fingerprint:string;createdAt:string;books:ImportedBook[];}
export interface ImportPreview {document:ImportDocument;receipt:ImportReceipt|null;}
export interface ImportOptions {taxonomy:Taxonomy;collections:{slug:string;name:string}[];}
