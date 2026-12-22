import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ComboCardView } from './combo-card';
import { card } from '../combo-test-data';

describe('Combo card', () => {
  it('shows a placeholder instead of an image when the combo has no photo', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(ComboCardView);
    f.componentRef.setInput('combo', card({ cover: null }));
    f.detectChanges();
    expect(f.nativeElement.querySelector('img')).toBeNull();
    expect(f.nativeElement.querySelector('.placeholder')).not.toBeNull();
  });
  it('lays out as a row on the book page', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(ComboCardView);
    f.componentRef.setInput('combo', card());
    f.componentRef.setInput('layout', 'row');
    f.detectChanges();
    expect(f.nativeElement.querySelector('.combo-card.row')).not.toBeNull();
    expect(f.nativeElement.textContent).toContain('Tiết kiệm 50.000');
  });
  it('gives the photo its real proportions', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(ComboCardView);
    f.componentRef.setInput('combo', card({ cover: { ...card().cover!, width: 1600, height: 900 } }));
    f.detectChanges();
    const img = f.nativeElement.querySelector('img');
    expect(img.getAttribute('src')).toContain('size=800');
    expect([img.getAttribute('width'), img.getAttribute('height')]).toEqual(['1600', '900']);
  });
});
