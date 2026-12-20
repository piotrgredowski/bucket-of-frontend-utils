import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { RandomDrawComponent } from './random-draw.component';

@NgModule({
  imports: [
    CommonModule,
    RouterModule.forChild([{ path: '', component: RandomDrawComponent }]),
    RandomDrawComponent,
  ],
})
export class RandomDrawModule {}
