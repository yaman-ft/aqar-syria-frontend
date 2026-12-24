import { Component } from '@angular/core';

@Component({
  selector: 'app-brand-logo',
  template: '<img src="/aqarsyrianl-wordmark.png" width="225" height="45" alt="AqarSyriaNL" />',
  styles:
    ':host{display:inline-flex}img{display:block;width:var(--logo-width,180px);height:auto;max-width:100%}',
})
export class BrandLogo {}
