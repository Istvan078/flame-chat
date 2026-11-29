import { inject, Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Chat } from '../features/messaging/chat.model';

@Injectable({
  providedIn: 'root',
})
export class UtilityService {
  private translate = inject(TranslateService);

  ////////// CHATEKHEZ ÉS BARÁT AZONOSÍTÓHOZ ID GENERÁLÓ FUNKCIÓ ////////////
  randomIdGenerator(message?: Chat) {
    const idString = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let chatId = 'chat_id_';
    let friendId = 'friend_id_';
    for (let i = 0; i <= 8; i++) {
      if (message?.message.timeStamp) {
        chatId += idString.charAt(Math.round(Math.random() * 30));
      } else {
        friendId += idString.charAt(Math.round(Math.random() * 30));
      }
    }
    if (message?.message.timeStamp) return '_' + chatId;
    else return friendId;
  }

  calcMinutesPassed(sentMessDate: any) {
    const lang = localStorage.getItem('lang');
    const newDate = new Date().getTime();
    sentMessDate = new Date(sentMessDate).getTime();
    if (!Number.isFinite(sentMessDate)) {
      return;
    }
    // A különbség milliszekundumokban
    const diffMilliseconds = newDate - sentMessDate;
    // A különbség percekben
    let passedMinsSMessSent: number = 0;
    if (Math.sign(diffMilliseconds) === -1) passedMinsSMessSent = 0;
    else passedMinsSMessSent = Math.floor(diffMilliseconds / 1000 / 60);
    let hours: number = 0;
    for (let i = 60; i <= passedMinsSMessSent && i <= 1440; i += 60) {
      hours += 1;
    }

    let days: number = 0;
    for (
      let i = 1440;
      passedMinsSMessSent >= 1440 && i <= passedMinsSMessSent;
      i += 1440
    ) {
      days += 1;
    }

    if (passedMinsSMessSent < 60)
      return `${passedMinsSMessSent} ${this.translate.instant(
        'user.online.minutesAgo',
      )}`;

    if (hours < 24)
      return `${hours} ${this.translate.instant('user.online.hoursAgo')}`;

    if (hours >= 24)
      return `${days} ${this.translate.instant('user.online.daysAgo')}`;
  }

  getLanguage() {
    const lang = localStorage.getItem('lang');
    return lang === 'en' ? 'angol' : 'magyar';
  }
}
