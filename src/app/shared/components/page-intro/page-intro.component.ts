import { Component, Input } from '@angular/core';
import { IonicModule } from '../../ionic.module';

@Component({
  selector: 'app-page-intro',
  imports: [IonicModule],
  templateUrl: './page-intro.component.html',
  styleUrl: './page-intro.component.scss',
})
export class PageIntroComponent {
  @Input() title = '';
  @Input() icon = '';
  @Input() description = '';
}
