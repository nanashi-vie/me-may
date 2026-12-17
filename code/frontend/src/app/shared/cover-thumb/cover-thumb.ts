import { Pipe, PipeTransform } from '@angular/core';

/** Address of the small WebP copy of an admin cover; the plain address serves a 1280px JPEG. */
@Pipe({ name: 'coverThumb' })
export class CoverThumb implements PipeTransform {
  transform(url: string) {
    return url + (url.includes('?') ? '&' : '?') + 'size=320&format=webp';
  }
}
