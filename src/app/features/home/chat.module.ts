import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { HomeComponent } from './home.component';
import { SharedModule } from '../../shared/shared.module';
import { RouterModule } from '@angular/router';
import { ToastComponent } from '../../shared/ui/toast/toast.component';
import { MainMenuModalComponent } from '../../shell/main-menu-modal/main-menu-modal.component';
import { signedInRoutes } from '../../signed-in.routes';

// HA NINCS DISPLAYNAME A USERNEK NEM LÉPHET BE A CHAT ÚTVONALRA //
// Visszanavigálom profillétrehozó felületre
// const chatCanActivate: CanActivateFn = (route, state) => {
//   const router = inject(Router);
//   if (route.params['uid']) {
//     router.navigate(['/profile/' + route.params['uid']]);
//     return false;
//   }
//   return true;
// };

@NgModule({
  declarations: [HomeComponent, ToastComponent, MainMenuModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [SharedModule, RouterModule.forChild(signedInRoutes)],
  exports: [],
})
export class ChatModule {}
