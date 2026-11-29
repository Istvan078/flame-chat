import { Component, inject, OnInit } from '@angular/core';
import { PageIntroComponent } from 'src/app/shared/components/page-intro/page-intro.component';
import { IonContent } from '@ionic/angular';
import { DividerComponent } from 'src/app/shared/components/divider/divider.component';
import { TranslateService } from '@ngx-translate/core';
import { ToastService } from 'src/app/shared/services/toast.service';

@Component({
  selector: 'app-language',
  imports: [IonContent, PageIntroComponent, DividerComponent],
  templateUrl: './language.component.html',
  styleUrl: './language.component.scss',
})
export class LanguageComponent implements OnInit {
  translateService = inject(TranslateService);
  toastService = inject(ToastService);
  currentLang = 'hu';

  ngOnInit(): void {
    this.currentLang = this.translateService.getCurrentLang();
  }

  changeLang(choosenLang: string) {
    localStorage.setItem('lang', choosenLang);
    this.translateService.use(choosenLang);
    this.currentLang = choosenLang;
    this.toastService.show('Sikeres nyelvváltoztatás!', 'success');
  }
}
