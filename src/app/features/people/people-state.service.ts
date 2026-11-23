import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, map, Observable, Subject } from 'rxjs';
import deepmerge from 'deepmerge';
import { AuthService } from '../../core/session/auth.service';
import { PeopleService } from './people.service';
import { ForUserSubject, Friends, UserClass } from './user.model';

interface AllUserDetails {
  userProfiles: UserClass[];
  userProfile: UserClass;
  userProfilesUidsArr: string[];
  userFriends?: Friends[];
}

@Injectable({
  providedIn: 'root',
})
export class PeopleStateService {
  private auth = inject(AuthService);
  private base = inject(PeopleService);
  userProfile: UserClass = new UserClass();
  userProfiles: UserClass[] = [];
  forUserSubject: ForUserSubject = new ForUserSubject();
  userFriends: Friends[] = [];
  userNotFriends: UserClass[] = [];
  userSubject: BehaviorSubject<any> = new BehaviorSubject([]);
  friendsUids: string[] = [];
  signedAsFriendUids: string[] = [];
  userProfilesUidsArr: string[] = [];
  archFriendsUidsArr: string[] = [];
  loadingSubject: Subject<any> = new Subject();
  isUserOnlineNow: boolean = true;
  archivedFriends: any[] = [];

  constructor() {
    this.getUserProfiles().then(obs => {
      obs.subscribe(allUsrDtls => {
        this.userProfile = allUsrDtls.userProfile;
        this.userProfiles = allUsrDtls.userProfiles;
      });
    });
  }

  async getUserProfiles(): Promise<Observable<AllUserDetails>> {
    const user = await this.auth.getUser();
    return <any>this.base.getUserProfiles().pipe(
      map((uProfs: any[]) => {
        this.userProfiles = uProfs;
        this.userProfilesUidsArr = this.userProfiles.map(uP => uP.uid);
        const userProfile = uProfs.filter(uP => uP.uid === user.uid);
        Object.assign(this.userProfile, ...userProfile);
        if (this.userProfile?.friends)
          this.userFriends = Object.values(this.userProfile?.friends as any);
        this.setUserFriendsArray(this.userFriends);
        this.setUserNotFriendsArr();
        return {
          userProfiles: this.userProfiles,
          userProfilesUidsArr: this.userProfilesUidsArr,
          userProfile: this.userProfile,
          userFriends: this.userFriends,
        };
      }),
    );
  }

  setUserFriendsArray(userFriends: Friends[]) {
    this.userFriends = userFriends
      .map(fr => {
        const friendProf = this.userProfiles.find(uP => fr.friendId === uP.uid);
        if (fr.seenMe === undefined) {
          fr.seenMe = false;
          this.base.updateFriend(
            (fr as any).key,
            {
              seenMe: fr.seenMe,
            } as any,
            this.userProfile.key,
          );
        }
        // //////////////////// LEÍRÁS ///////////////////
        // // baratok kiszűrése //
        const now = Date.now(); // mostani idő milliszekundumban
        const fiveMinutesAgo = now - 5 * 60 * 1000;
        if (fr.confirmed || fr.areFriends !== false) {
          ((fr.displayName = friendProf?.displayName),
            (fr.profilePicture = friendProf?.profilePicture),
            (fr.email = friendProf?.email));
          if (friendProf?.lastTimeOnline)
            fr.online =
              friendProf?.lastTimeOnline < fiveMinutesAgo
                ? false
                : friendProf?.online;
          fr.lastTimeOnlineUnix = friendProf?.lastTimeOnline
            ? (fr.lastTimeOnlineUnix = friendProf?.lastTimeOnline)
            : 0;
          if (!this.friendsUids.includes(fr.friendId))
            this.friendsUids.push(fr.friendId);
        } else this.signedAsFriendUids.push(fr.friendId);
        if (fr?.archived && !this.archFriendsUidsArr.includes(fr.friendId)) {
          this.archFriendsUidsArr.push(fr.friendId);
          this.archivedFriends.push(fr);
        }
        return fr;
      })
      .filter(fr => fr?.confirmed !== false && fr.areFriends !== false);
  }

  setUserNotFriendsArr() {
    // //////////////////// LEÍRÁS ///////////////////
    // // nem baratok kiszűrése //
    const userProfilesCopy = deepmerge(this.userProfiles, []);
    this.userNotFriends = userProfilesCopy
      .filter(
        uP =>
          !this.friendsUids.includes(uP.uid) &&
          uP.uid !== this.userProfile.uid &&
          !this.signedAsFriendUids.includes(uP.uid),
      )
      .map((uP: any) => {
        uP.friendId = uP.uid;
        uP.friendKey = uP.key;
        delete uP.key;
        delete uP.uid;
        return uP;
      });

    this.signedAsFriendUids = [];
    this.friendsUids = [];
    this.forUserSubject.userFriends = this.userFriends;
    this.forUserSubject.userNotFriends = this.userNotFriends;
  }

  getFriends() {
    return this.base.getFriends(this.forUserSubject.userProfile.key).pipe(
      map(val => {
        console.log(`****GET FRIENDS LEFUTOTT****`);
        if (val.length) this.userFriends = val;
        if (this.userFriends.length) {
          this.setUserFriendsArray(this.userFriends);
          this.setUserNotFriendsArr();
          this.userSubject.next(this.forUserSubject);
        }
      }),
    );
  }

  getFriendsForNotifUpdate() {
    return this.base.getFriends(this.userProfile.key)?.pipe(
      map(frs => {
        console.log(`**GetFriendsForNotiUpdate**`);
        const friends = frs;
        let friendProfile: any = {};
        const seenMeArr = friends
          ?.filter(f => {
            return f.seenMe === true;
          })
          ?.map((fr, i, arr) => {
            friendProfile = this.userProfiles.find(
              uP => uP.uid === fr.friendId,
            );
            const friend = Object.assign({}, ...arr);
            friend.displayName = friendProfile?.displayName;
            friend.profilePicture = friendProfile?.profilePicture;
            friend.email = friendProfile?.email;
            friend.friendKey = fr.friendKey;
            return friend;
          });
        return seenMeArr;
      }),
    );
  }

  /////////////////////// LEÍRÁS //////////////////////////////
  // A ShowFriendsMessArr tömb értékeit állítja be //
  // új üzenetnél és mikor elolvassuk az üzenetet //
  filterShowFriendsMessArr(
    haventSeenMessagesArr: any[],
    showFriendsMess: any[],
  ) {
    // a nemlátott üzenetek tömböt iterálja, kiszűri a baráttól való
    // eddig nem láttott üzeneteket és kap egy
    // seen:false property-t + az adott barát összes többi tulajdonságát
    const messSenderIds = haventSeenMessagesArr?.map(
      mess => mess?.message?.senderId,
    );
    const friendNewMessageFrom: any = this.userFriends
      ?.filter(fr => messSenderIds?.includes(fr.friendId))
      .map(fr => ({ ...fr, seen: false }));
    const allFriendsAndNMessFromArr = [
      ...friendNewMessageFrom,
      ...(this.userFriends || ''),
    ];
    // objektum ami segít kiszűrni a duplikációkat a tömbből
    const seenFriendIds: any = {};
    const friendsWithNewMess: any[] = [];
    console.log(this.archFriendsUidsArr);
    showFriendsMess = allFriendsAndNMessFromArr.filter((fr, i) => {
      if (
        (fr?.archived &&
          !this.archFriendsUidsArr.includes(fr.friendId) &&
          !fr?.newMessageNumber) ||
        (fr?.archivedAftNewMess &&
          !this.archFriendsUidsArr.includes(fr.friendId))
      ) {
        this.archivedFriends.push(fr);
        this.archFriendsUidsArr.push(fr.friendId);
      }
      this.forUserSubject.archivedFriends = this.archivedFriends;
      if (fr?.newMessageNumber && !fr?.archivedAftNewMess && !fr?.archived) {
        friendsWithNewMess.push(fr);
      }
      // Ha ez az első alkalom, hogy találkozunk ezzel a friendId-val, akkor visszatérünk igazzal, hogy a barát objektumot a szűrt tömbbe tegyük
      if (
        !seenFriendIds[fr.friendId] &&
        !this.archFriendsUidsArr.includes(fr.friendId)
      ) {
        seenFriendIds[fr.friendId] = true;
        return true;
      }
      return false;
    });
    console.log(showFriendsMess);
    friendsWithNewMess.sort((a, b) => b?.newMessSentTime - a?.newMessSentTime);
    const didntSendMsgToMeArr = showFriendsMess
      .filter(fr => !fr.newMessageNumber && !fr.newMessSentTime)
      .sort((a, b) => b.lastTimeOnlineUnix - a.lastTimeOnlineUnix);
    const sentMsgToMeArr = showFriendsMess
      .filter(mess => mess?.newMessSentTime && !mess?.newMessageNumber)
      .sort((a, b) => b.newMessSentTime - a.newMessSentTime);
    showFriendsMess = [...sentMsgToMeArr, ...didntSendMsgToMeArr];
    showFriendsMess.unshift(...friendsWithNewMess);
    console.log('***ISMERŐS ÜZENETFEJEK SZŰRVE(FSM)***');
    if (this.forUserSubject.archivedFriends?.length)
      this.subjectValueTransfer(this.forUserSubject, this.userSubject);
    console.log(showFriendsMess);
    return showFriendsMess;
  }

  async handleOnline() {
    if (!this.isUserOnlineNow) {
      await this.base.updateUserData(
        { online: true, lastTimeOnline: new Date().getTime() },
        this.userProfile?.key,
      );
      this.isUserOnlineNow = true;
    }
  }

  async handleOffline() {
    if (this.isUserOnlineNow) {
      await this.base.updateUserData(
        { online: false, lastTimeOnline: new Date().getTime() },
        this.userProfile?.key,
      );
      this.isUserOnlineNow = false;
    }
  }

  /**
   * subject és a next értékének egymás utáni sorrendben kell lenni
   * ha több subject-et adsz át a funkciónak
   * @param {any} nextValue - Next értéke.
   * @param {Subject} subject - Választott subject.
   * @param {number} nextValuesArr - Nextértékek tömb
   * @param {number} subjectsArr - Subjects tömb
   */
  subjectValueTransfer(
    nextValue: any,
    subject: Subject<any> | BehaviorSubject<any>,
    nextValuesArr?: any[],
    ...subjectsArr: Subject<any>[] | BehaviorSubject<any>[]
  ) {
    if (subject) subject.next(nextValue);
    if (subjectsArr.length && nextValuesArr?.length) {
      subjectsArr.forEach((sub, i) => sub.next(nextValuesArr[i]));
    }
  }
}
