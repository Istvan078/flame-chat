import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { from, switchMap } from 'rxjs';
import { Environments } from '../../environments';

// A saját API-nkra (Cloud Functions) menő kérésekhez friss ID tokent csatol.
// A getIdToken() a tárolt tokent adja vissza, és lejárat előtt magától
// frissíti, így egy órán túl nyitva hagyott appban sem jár le.
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(Environments.API_URL)) return next(req);
  const afAuth = inject(AngularFireAuth);
  const token = afAuth.currentUser.then(user => user?.getIdToken() ?? null);
  return from(token).pipe(
    switchMap(idToken =>
      next(
        idToken ? req.clone({ setHeaders: { Authorization: idToken } }) : req,
      ),
    ),
  );
};
