// import { MessagesService } from 'src/app/features/messaging/messages.service';
// import { HttpClient } from '@angular/common/http';
// import { Component, Input, OnInit, inject } from '@angular/core';
// import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
// import { Environments } from 'src/app/environments';
// import { MyPost, Post } from 'src/app/features/posts/models/post.model';
// import { Friends, UserClass } from 'src/app/features/people/user.model';
// import { AuthService } from 'src/app/core/session/auth.service';
// import { ToastService } from 'src/app/shared/services/toast.service';
// import { PostsService } from 'src/app/features/posts/services/posts.service';

// @Component({
//   selector: 'app-modal',
//   templateUrl: './modal.component.html',
//   styleUrls: ['./modal.component.scss'],
//   standalone: false,
// })
// export class ModalComponent implements OnInit {
//   usersApiUrl = Environments.API_URL;
//   activeModal = inject(NgbActiveModal);
//   isSelectFriend = false;
//   selectedFriend?: Friends;
//   isNewsSharing = false;
//   selectedValue: any = 'news';
//   options = [
//     { value: 'news', label: 'Hírfolyam' },
//     { value: 'friend-profile', label: 'Ismerős profiljában' },
//   ];
//   profChange = false;
//   @Input() name: string = '';
//   @Input() friendName: string = '';
//   @Input() userName: string = '';
//   @Input() user: UserClass = new UserClass();
//   @Input() userFriends?: Friends[];
//   @Input() uid: string = '';
//   @Input() userEmail: string = '';
//   @Input() post: Post = new Post();
//   @Input() likedPeople: any[] = [];
//   @Input() isSubscribedToNotif: boolean = true;
//   @Input() error: any;
//   @Input() isWantToUnsub: boolean = false;
//   @Input() userOptionsMenu: any;

//   constructor(
//     private http: HttpClient,
//     private firestoreService: PostsService,
//     private toastService: ToastService,
//     private baseService: MessagesService,
//     private authService: AuthService,
//   ) {}

//   ngOnInit(): void {
//     if (this.selectedValue === 'news') this.isNewsSharing = true;
//     console.log(this.post);
//   }

//   deleteUser() {
//     this.http
//       .post(this.usersApiUrl + 'deleteUser', { uid: this.uid })
//       .subscribe(res => console.log(res));
//   }

//   chooseFriend(friend: Friends) {
//     this.isSelectFriend = false;
//     this.selectedFriend = friend;
//     this.selectedValue = 'friend';
//   }

//   changeProfile() {
//     this.profChange = true;
//   }

//   signOut() {
//     this.authService.signOut();
//     this.user = new UserClass();
//     this.back();
//   }

//   backToOptions() {
//     this.isSelectFriend = false;
//     this.selectedValue = 'news';
//     this.selectedFriend = undefined;
//   }

//   back() {
//     this.activeModal.dismiss('Nem');
//   }

//   subscribeOrUnsubToNotifications() {
//     this.activeModal.close('Igen');
//   }

//   async sharePostOnFriendProfile() {
//     // const postShared = await this.firestoreService.createPost(
//     //   this.post!
//     //   // this.selectedFriend?.friendKey,
//     // );
//     this.post.newestTimeStamp = new Date().getTime();
//     if (this.selectedFriend?.friendKey) {
//       const sharedWithMe = {
//         byWhoKey: this.user.key,
//         friendUid: this.user.uid,
//         myKey: this.selectedFriend.friendKey,
//         timeStamp: new Date().getTime(),
//       };
//       if (!this.post.userKeys?.length) {
//         this.post.userKeys = [this.selectedFriend.friendKey];
//         const sharedPostWithFriend = await this.firestoreService.updatePost(
//           this.post.id,
//           { userKeys: [this.selectedFriend.friendKey] },
//         );
//       }
//       if (this.post.userKeys?.length) {
//         if (!this.post.userKeys.includes(this.selectedFriend.friendKey)) {
//           const sharedPostWithFriend = await this.firestoreService.updatePost(
//             this.post.id,
//             {
//               userKeys: [...this.post.userKeys, this.selectedFriend.friendKey],
//             },
//           );
//         }
//       }
//       ////////////// LEÍRÁS  /////////
//       // Még nincs megosztva senkivel a poszt
//       if (!this.post.sharedWith?.length) {
//         this.post.sharedWith = [sharedWithMe];
//         console.log('Még nincs megosztva senkivel');
//         const sharedPostWithFriend = await this.firestoreService.updatePost(
//           this.post.id,
//           {
//             sharedWith: [sharedWithMe],
//             newestTimeStamp: this.post.newestTimeStamp,
//           },
//         );
//         ////////////// LEÍRÁS  /////////
//         // Már megvan osztva velem a poszt
//       } else if (this.post.userKeys.includes(this.selectedFriend.friendKey)) {
//         const num2 = this.post.sharedWith.findIndex(
//           sWithMe => sWithMe.myKey === this.selectedFriend?.friendKey,
//         );
//         this.post.sharedWith.splice(num2, 1);
//         const sharedPostWithFriend = await this.firestoreService.updatePost(
//           this.post.id,
//           {
//             sharedWith: [...this.post.sharedWith, sharedWithMe],
//             newestTimeStamp: this.post.newestTimeStamp,
//           },
//         );
//         this.post.sharedWith.push(sharedWithMe);
//       } else {
//         ////////////// LEÍRÁS  /////////
//         // Már megvan osztva valakivel a poszt, de nem velem
//         const sharedPostWithFriend = await this.firestoreService.updatePost(
//           this.post.id,
//           {
//             sharedWith: [...this.post.sharedWith, sharedWithMe],
//             newestTimeStamp: this.post.newestTimeStamp,
//           },
//         );
//         this.post.sharedWith.push(sharedWithMe);
//         this.post.userKeys.push(this.selectedFriend.friendKey);
//       }
//       const friendPosts = await this.firestoreService.getMyPosts(
//         this.selectedFriend.friendKey,
//       );
//       const alreadyHasThisPost = friendPosts.find((fP: MyPost) => {
//         return fP.fromPostId === this.post.id;
//       });
//       if (!alreadyHasThisPost?.fromPostId) {
//         const forMyPrivatePost: MyPost = {
//           fromPostId: this.post.id,
//           seen: false,
//           liked: [],
//           comments: [],
//         };
//         const myPostRef = await this.firestoreService.createMyPost(
//           forMyPrivatePost,
//           this.selectedFriend.friendKey,
//         );
//         await this.firestoreService.updateMyPost(
//           this.selectedFriend.friendKey,
//           myPostRef.id,
//           { id: myPostRef.id },
//         );
//       }

//       // this.firestoreService.getMyPostsNotiSubj().next();
//     }

//     this.firestoreService.sharedPostIdSubject.next(this.post.id);
//     this.baseService.selectedFriendSubject.next(this.selectedFriend);
//     // this.toastService.addToast(
//     //   'Sikeres megosztás',
//     //   this.selectedFriend?.displayName + ' nevű felhasználóval',
//     // );
//     this.activeModal.close();
//   }

//   // BEFEJEZNI A METÓDUST és Az új tartalmat! // LEÍRÁS
//   async sharePostPublicly() {
//     console.log(this.post);
//     const actualTime = new Date().getTime();
//     const forSharingPostPublicly = {
//       byWhoKey: this.user.key,
//       timeStamp: actualTime,
//     };
//     if (this.post.sharedPublicly?.length) {
//       const alreadySharedByUserInd = this.post.sharedPublicly?.findIndex(
//         sh => sh.byWhoKey === this.user.key,
//       );
//       console.log(alreadySharedByUserInd);
//       if (alreadySharedByUserInd >= 0) {
//         this.post.sharedPublicly?.splice(alreadySharedByUserInd, 1);
//       }
//     }
//     await this.firestoreService.updatePost(this.post.id, {
//       sharedPubliclyNewestTimeStamp: actualTime,
//       sharedPublicly: this.post.sharedPublicly?.length
//         ? [...this.post.sharedPublicly, forSharingPostPublicly]
//         : [forSharingPostPublicly],
//     });
//     this.post.sharedPublicly?.push(forSharingPostPublicly);
//     // this.toastService.addToast('', 'Sikeres megosztás');
//     this.activeModal.close(actualTime);
//   }

//   onOptionSelected(event: any) {
//     const selectElement = event.target as HTMLSelectElement;
//     this.selectedValue = selectElement.value;
//     if (this.selectedValue === 'friend-profile') {
//       this.isSelectFriend = true;
//       this.isNewsSharing = false;
//       console.log(this.isSelectFriend);
//       console.log(this.isNewsSharing);
//     }
//     if (this.selectedValue === 'news') {
//       this.isNewsSharing = true;
//       this.isSelectFriend = false;
//     }
//   }
// }

// @if(name) {
// <ng-container>
//   <div class="modal-header">
//     <h5 class="modal-title">
//       {{ friendName }}
//     </h5>
//     <button
//       (click)="activeModal.dismiss('Cross-click')"
//       type="button"
//       class="btn-close"
//       data-bs-dismiss="modal"
//       aria-label="Close"
//     ></button>
//   </div>
//   <div class="modal-body">
//     <p>{{ name }}</p>
//   </div>
//   <div class="modal-footer">
//     <button
//       (click)="activeModal.close('Close click')"
//       type="button"
//       class="btn btn-secondary green"
//       data-bs-dismiss="modal"
//     >
//       <span class="icons"
//         ><mat-icon>
//           {{ 'done' }}
//         </mat-icon></span
//       >
//     </button>
//   </div>
// </ng-container>
// } @if(userName) {
// <ng-container>
//   <div class="modal-header">
//     <h5 class="modal-title">
//       {{ userName }}
//     </h5>
//   </div>
//   <div class="modal-body">
//     <h3>Biztos, hogy törölni akarod {{ userName }}-t?</h3>
//   </div>
//   <div class="modal-footer">
//     <button
//       (click)="deleteUser(); activeModal.close()"
//       type="button"
//       class="btn btn-danger"
//       data-bs-dismiss="modal"
//     >
//       <span class="text-white align-middle"
//         >Igen
//         <mat-icon class="text-white align-middle">
//           {{ 'done' }}
//         </mat-icon></span
//       >
//     </button>
//     <button
//       (click)="activeModal.dismiss('Modal bezárva')"
//       type="button"
//       class="btn btn-secondary green"
//       data-bs-dismiss="modal"
//     >
//       Nem <mat-icon class="align-middle">cancel</mat-icon>
//     </button>
//   </div>
// </ng-container>
// } @if(userEmail) {
// <ng-container>
//   <div class="modal-body">
//     <h3>
//       Megerősítő e-mail sikeresen elküldve a megadott e-mail-címre:
//       <span class="email">{{ userEmail }}</span
//       >,
//       <b> kattints a benne levő linkre az e-mail címed megerősítéséhez. </b> Az
//       e-mail címed megerősítése után tudsz sikeresen bejelentkezni.
//     </h3>
//   </div>
//   <div class="modal-footer">
//     <button
//       (click)="activeModal.close('Modal bezárva')"
//       data-bs-dismiss="modal"
//       type="button"
//       class="btn btn-secondary green"
//     >
//       Rendben <mat-icon class="align-middle">done</mat-icon>
//     </button>
//   </div>
// </ng-container>
// } @if(likedPeople.length) {
// <ng-container>
//   <div class="modal-header">
//     <h4 class="modal-title">
//       <mat-icon class="text-secondary align-middle me-2">people</mat-icon
//       ><b>Emberek, akiknek tetszik a bejegyzés</b>
//     </h4>
//   </div>
//   <div class="modal-body">
//     @for(person of likedPeople; track person){
//     <h3>
//       <mat-icon class="text-primary align-middle me-2">thumb_up</mat-icon
//       >{{ person.displayName }}
//     </h3>
//     }
//   </div>
//   <div class="modal-footer">
//     <button
//       (click)="activeModal.close()"
//       type="button"
//       class="btn btn-success"
//       data-bs-dismiss="modal"
//     >
//       <span class="text-white align-middle"
//         >Oké
//         <mat-icon class="text-white align-middle">
//           {{ 'done' }}
//         </mat-icon></span
//       >
//     </button>
//   </div>
// </ng-container>
// } @if(error?.message){
// <ng-container>
//   <div class="modal-header">
//     <h4 class="modal-title">
//       <mat-icon class="text-warning align-middle me-2">error</mat-icon
//       ><b>{{ error.message }}</b>
//     </h4>
//   </div>
//   <div class="modal-footer">
//     <button
//       (click)="activeModal.close()"
//       type="button"
//       class="btn btn-success"
//       data-bs-dismiss="modal"
//     >
//       <span class="text-white align-middle"
//         >Oké
//         <mat-icon class="text-white align-middle">
//           {{ 'done' }}
//         </mat-icon></span
//       >
//     </button>
//   </div>
// </ng-container>
// } @if(post.id && !isSelectFriend) {
// <ng-container>
//   <div class="modal-header">
//     <h4 class="modal-title">
//       <img
//         [src]="user.profilePicture"
//         width="25px"
//         height="25px"
//         class="text-secondary align-middle me-2 rounded-circle"
//       />
//       <b>{{ user.displayName }}</b>
//     </h4>
//   </div>
//   <div class="modal-body">
//     <form>
//       <select
//         #whereToShareSelect
//         (change)="onOptionSelected($event)"
//         name="where-to-share"
//         class="form-select"
//         id="where-to-share"
//         [(ngModel)]="selectedValue"
//       >
//         @for(option of options; track option.value) {
//         <option [value]="option.value">
//           {{ option.label }}
//         </option>
//         } @if(selectedFriend?.displayName) {
//         <option value="friend">
//           {{ selectedFriend?.displayName }}
//         </option>

//         }
//       </select>
//     </form>
//   </div>
//   <div class="modal-footer">
//     <button
//       (click)="
//         !isNewsSharing && this.selectedFriend
//           ? sharePostOnFriendProfile()
//           : sharePostPublicly()
//       "
//       type="button"
//       class="btn btn-success"
//       data-bs-dismiss="modal"
//       [disabled]="!selectedFriend && !isNewsSharing"
//     >
//       <span class="text-white align-middle"
//         >Megosztás most
//         <mat-icon class="text-white align-middle">
//           {{ 'reply' }}
//         </mat-icon></span
//       >
//     </button>
//   </div>
// </ng-container>
// } @if(isSelectFriend) {
// <div>
//   <div class="modal-body select-friends-modal">
//     <h2>
//       <mat-icon (click)="backToOptions()" class="align-middle me-2"
//         >arrow_back</mat-icon
//       >
//       Ismerős választása
//     </h2>
//     @for(fr of userFriends; track fr){
//     <h3 (click)="chooseFriend(fr)" class="friend-h3">
//       <mat-icon
//         style="width: fit-content; height: fit-content"
//         class="align-middle me-2 d-inline-flex"
//         ><img
//           width="50px"
//           height="50px"
//           [src]="fr.profilePicture"
//           alt="Profilkép"
//         /> </mat-icon
//       >{{ fr.displayName }}
//     </h3>
//     }
//   </div>
// </div>
// } @if(!isSubscribedToNotif) {
// <ng-container>
//   <div class="modal-body notif-main-container">
//     <h2 class="text-center">
//       <mat-icon (click)="back()" class="align-middle me-2">arrow_back</mat-icon>
//       Szeretnél feliratkozni az értesítésekre a neked küldött üzenetekről?
//       (Bármikor módosítható)
//     </h2>
//     <h3 class="friend-h3 notification">
//       <mat-icon
//         style="width: fit-content; height: fit-content"
//         class="align-middle me-2 d-inline-flex"
//         >notifications</mat-icon
//       >
//       <button
//         (click)="subscribeOrUnsubToNotifications()"
//         class="me-2"
//         color="primary"
//         mat-raised-button
//       >
//         Igen
//       </button>
//       <button (click)="back()" class="bg-warning" mat-raised-button>Nem</button>
//     </h3>
//   </div>
// </ng-container>
// } @if(isWantToUnsub) {
// <ng-container>
//   <div class="modal-body notif-main-container">
//     <h2 class="text-center">
//       <mat-icon (click)="back()" class="align-middle me-2">arrow_back</mat-icon>
//       Biztos, hogy szeretnél leiratkozni az értesítésekről? (Nem fogsz
//       értesítést kapni a neked küldött üzenetekről)
//     </h2>
//     <h3 class="friend-h3 notification">
//       <mat-icon
//         style="width: fit-content; height: fit-content"
//         class="align-middle me-2 d-inline-flex"
//         >notifications_off</mat-icon
//       >
//       <button
//         (click)="subscribeOrUnsubToNotifications()"
//         class="me-2"
//         color="primary"
//         mat-raised-button
//       >
//         Igen
//       </button>
//       <button (click)="back()" class="bg-warning" mat-raised-button>Nem</button>
//     </h3>
//   </div>
// </ng-container>
// } @if(userOptionsMenu){
// <div>
//   <div class="modal-body select-friends-modal">
//     <div (click)="changeProfile()" class="d-flex align-items-center">
//       <mat-icon (click)="back()" class="align-middle me-2">arrow_back</mat-icon>
//       <div class="me-3">
//         <img
//           class="rounded-circle"
//           width="50px"
//           height="50px"
//           [src]="user.profilePicture"
//           alt="Profilkep"
//         />
//       </div>
//       <div>
//         <h2 class="m-0">{{ user.displayName }}</h2>
//         <p>Profilvaltas</p>
//       </div>
//     </div>
//     <!-- @for(fr of userFriends; track fr){
//     <h3 (click)="chooseFriend(fr)" class="friend-h3">
//       <mat-icon
//         style="width: fit-content; height: fit-content"
//         class="align-middle me-2 d-inline-flex"
//         ><img
//           width="50px"
//           height="50px"
//           [src]="fr.profilePicture"
//           alt="Profilkép"
//         /> </mat-icon
//       >{{ fr.displayName }}
//     </h3>
//     } -->
//     @if(profChange) { @if(user.uid) {
//     <h3 (click)="signOut()" class="friend-h3 mt-4 text-center">
//       <mat-icon
//         style="width: fit-content; height: fit-content"
//         class="align-middle me-2 d-inline-flex"
//         ><img
//           width="50px"
//           height="50px"
//           [src]="user.profilePicture"
//           alt="Profilkép"
//         /> </mat-icon
//       >{{ user.displayName }} - Kijelentkezés
//     </h3>
//     } }
//   </div>
// </div>
// }
