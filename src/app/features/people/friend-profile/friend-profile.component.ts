import { PeopleService } from 'src/app/features/people/people.service';
import { Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { UserClass } from 'src/app/features/people/user.model';
import { ToastService } from 'src/app/shared/services/toast.service';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { SharedModule } from '../../../shared/shared.module';
import { TranslateService } from '@ngx-translate/core';
import { FriendshipStateService } from '../../friendships/friendship-state.service';
import { BottomSheetService } from 'src/app/shared/services/bottom-sheet.service';
import { IonIcon } from '@ionic/angular';

@Component({
  selector: 'app-friend-profile',
  templateUrl: './friend-profile.component.html',
  styleUrls: ['./friend-profile.component.scss'],
  standalone: true,
  imports: [IonIcon, SharedModule],
})
export class FriendProfileComponent implements OnInit, OnDestroy {
  private readonly friendshipState = inject(FriendshipStateService);
  private readonly bottomSheet = inject(BottomSheetService);
  private readonly translate = inject(TranslateService);
  @ViewChild(MatPaginator, { static: false }) paginator!: MatPaginator;
  friendProfile: UserClass = new UserClass();
  friendProfileSubscription!: Subscription;
  userProfilesSubscription!: Subscription;

  actIndex: number = 0;
  viewIndex: number = 0;

  showFriendsOn: boolean = false;
  isBlocked: boolean = false;

  allPicsArr: any[] = [];
  profilesOfFriendsArr: UserClass[] = [];

  tableDataSource!: MatTableDataSource<UserClass>;
  columnsToDisplay: string[] = ['name', 'profilePicture', 'birthDate'];

  constructor(
    private actRoute: ActivatedRoute,
    private base: PeopleService,
    private utilService: PeopleStateService,

    // paginator opciói
    private pag: MatPaginatorIntl,
    private toastService: ToastService,
    private router: Router,
  ) {}

  showPicBig(i: number) {
    // nagykép beállítása
    this.viewIndex = this.actIndex + i;
  }

  showFriends() {
    // paginator beállítása, promise lefuttatása
    if (this.profilesOfFriendsArr.length > 0) {
      this.waitUntilPaginatorIsSet().then(
        (pag: any) => (this.tableDataSource.paginator = pag),
      );
    }
  }

  waitUntilPaginatorIsSet() {
    // promise a paginator működéséhez
    return new Promise((res, rej) => {
      const interval = setInterval(() => {
        if (this.paginator !== undefined) {
          clearInterval(interval);
          res(this.paginator);
        }
      });
    });
  }

  toLeft() {
    // balra lépegetés képeknél
    if (this.actIndex > 0) this.actIndex--;
    this.friendProfile.pictures = this.allPicsArr.slice(
      this.actIndex,
      this.actIndex + 3,
    );
  }

  toRight() {
    // jobbra lépegetés képeknél
    if (this.actIndex + 4 <= this.allPicsArr.length) this.actIndex++;
    this.friendProfile.pictures = this.allPicsArr.slice(
      this.actIndex,
      this.actIndex + 3,
    );
  }

  ngOnInit(): void {
    // Click eseményre barát uid átküldve út paraméterként, feliratkozva rá
    // BehaviorSubject küldi el a chat komponensből a barát profilját
    this.actRoute.params.subscribe((uid: any) => {
      this.friendProfileSubscription = this.base.friendProfileSubject.subscribe(
        frObj => {
          if (frObj.uid) {
            this.friendProfile = frObj;
            // A barát képobjektumának átalakítása iterálhatóvá, utána mapelem
            // 2 tömbben elmentem a képeket a slice metódus alkalmazásához
            // A this.allPicsArr-ben megmaradnak az eredeti képek
            if (this.friendProfile?.pictures) {
              this.setAndSlicePictures();
            }

            // Barátok listája összegyűjtése és tömbbe helyezése
            this.userProfilesSubscription =
              this.base.userProfilesSubject.subscribe((uProfs: UserClass[]) => {
                if (this.friendProfile.friends) {
                  var friendsArr = Object.values(
                    this.friendProfile.friends as any,
                  ).map((friend: any) => {
                    if (
                      friend?.areFriends === true ||
                      friend?.confirmed === true
                    )
                      return friend.friendId;
                  });
                }

                this.profilesOfFriendsArr = uProfs.filter((uP: UserClass) => {
                  if (uP.age < 1 || (!uP.age && uP.birthDate)) {
                    uP.age = 2024 - +uP.birthDate.substring(0, 4);
                  }
                  if (friendsArr) return friendsArr.includes(uP.uid);
                });

                // paginator címke
                this.pag.itemsPerPageLabel =
                  'Ismerősők megjelenítése egyszerre:';

                // matTable adatforrásának beállítása
                this.tableDataSource = new MatTableDataSource<any>(
                  this.profilesOfFriendsArr,
                );
              });
          }
        },
      );
    });
  }

  async blockPerson() {
    const uid = this.friendProfile.uid;
    if (!uid) return;

    const name =
      this.friendProfile.displayName ||
      this.translate.instant('friends.unknownUser');
    const { role } = await this.bottomSheet.confirm({
      componentProps: {
        icon: 'ban-outline',
        title: this.translate.instant('friends.blockDialog.title', { name }),
        description: this.translate.instant('friends.blockDialog.description'),
        confirmText: this.translate.instant('friends.blockDialog.confirm'),
        cancelText: this.translate.instant('friends.blockDialog.cancel'),
      },
    });
    if (role !== 'confirm') return;

    const blocked = await this.friendshipState.block(uid);
    if (!blocked) return;
    this.isBlocked = true;

    const userProf = this.utilService.userProfile;
    const blockedPeople = userProf.blockedPeople ?? [];
    if (!blockedPeople.includes(uid))
      userProf.blockedPeople = [...blockedPeople, uid];
    try {
      await this.base.updateUserData(
        { blockedPeople: userProf.blockedPeople },
        userProf.key,
      );
    } catch (error) {
      console.warn('A régi tiltólista frissítése sikertelen:', error);
    }

    void this.router.navigate(['/']);
  }

  setAndSlicePictures() {
    if (!Array.isArray(this.friendProfile.pictures)) {
      const picturesArr = Object.values(this.friendProfile.pictures);
      const picUrlsArr = picturesArr.map((pic: any) => pic?.url);
      this.friendProfile.pictures = picUrlsArr;
      this.allPicsArr = picUrlsArr;
    } else
      this.friendProfile.pictures = this.friendProfile.pictures.slice(0, 3);
  }

  toChosenUserProfile(userUid: string) {
    (this.friendProfile as any) = this.profilesOfFriendsArr.find(
      prof => prof.uid === userUid,
    )!;
    this.base.friendProfileSubject.next(this.friendProfile);
    this.showFriends();
    this.router.navigate([`/${userUid}/friend-profile`]);
  }

  ngOnDestroy(): void {
    // Subject leiratkozások
    if (this.userProfilesSubscription) {
      this.userProfilesSubscription.unsubscribe();
    }
    if (this.friendProfileSubscription) {
      this.friendProfileSubscription.unsubscribe();
    }
  }
}
