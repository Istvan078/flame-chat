import { Component } from '@angular/core';
import { DividerComponent } from 'src/app/shared/components/divider/divider.component';
import { PageIntroComponent } from 'src/app/shared/components/page-intro/page-intro.component';
import { IonicModule } from 'src/app/shared/ionic.module';

@Component({
  selector: 'app-privacy',
  imports: [PageIntroComponent, IonicModule, DividerComponent],
  templateUrl: './privacy.component.html',
  styleUrl: './privacy.component.scss',
})
export class PrivacyComponent {}
