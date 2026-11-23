import { PeopleService } from 'src/app/features/people/people.service';
import { MessagingFirestoreService } from 'src/app/features/messaging/messaging-firestore.service';
import { resizeImage } from 'src/app/shared/utils/resize-image';
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Subscription, map } from 'rxjs';
import { FilesModalComponent } from '../../../shared/ui/files-modal/files-modal.component';
import { Router } from '@angular/router';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { SharedModule } from '../../../shared/shared.module';

@Component({
  selector: 'app-album',
  templateUrl: './album.component.html',
  styleUrls: ['./album.component.scss'],
  standalone: true,
  imports: [SharedModule],
})
export class AlbumComponent implements OnInit, OnDestroy {
  @HostListener('window:beforeunload', ['$event']) // Mielőtt újratölti az oldalt eseményfigyelő
  unloadHandler(event: Event) {
    localStorage.setItem('shouldNavigate', 'true');
  }

  private picturesSubscription!: Subscription;
  private picsSub!: Subscription;
  private userProfSub!: Subscription;
  uploadFinished: boolean = true;
  userProf: any = {};
  // picturesUrl: any[] = [];
  userPictures: any[] = [];
  selectedFiles: any[] = [];
  filesArr: any[] = [];
  percent: number = 0;
  @ViewChild('picUploadInput') picUploadInput?: ElementRef<HTMLInputElement>;
  constructor(
    private base: PeopleService,
    private snackbar: MatSnackBar,
    private modalRef: NgbModal,
    private firestore: MessagingFirestoreService,
    private router: Router,
    private utilsService: PeopleStateService
  ) {}
  ngOnInit(): void {
    const shouldNavigate = localStorage.getItem('shouldNavigate');
    if (shouldNavigate === 'true') {
      localStorage.removeItem('shouldNavigate');
      this.router.navigate(['chat']);
    }
    // this.picturesSubscription = this.base.picturesSubject.subscribe(url => {
    //   this.picturesUrl.push(url);
    // });
    this.userProfSub = this.base.userProfileSubject.subscribe(uP => {
      this.userProf = uP;
      new Promise((res, rej) => {
        this.picsSub = this.base
          .getData(uP)
          .snapshotChanges()
          .pipe(
            map(changes =>
              changes.map(c => ({ key: c.payload.key, ...c.payload.val() }))
            )
          )
          .subscribe(pictures => {
            this.userPictures = pictures;
            if (!this.userPictures.length) rej('----NINCSENEK KÉPEK----');
            if (this.userPictures.length) {
              res('****KÉPEK LEKÉRVE****');
            }
          });
      })
        .then(res => console.log(res))
        .catch(err =>
          this.snackbar.open(
            'Nincs feltöltött kép, tölts fel képeket az albumodba!',
            'Bezár',
            {
              duration: 60000,
            }
          )
        );
    });
  }

  viewPic(i: number) {
    const actModal = this.modalRef.open(FilesModalComponent, {
      centered: true,
    });
    actModal.componentInstance.picturesArr = this.userPictures;
    actModal.componentInstance.viewIndex = i;
  }

  selectedFs($event: any) {
    this.uploadFinished = false;
    this.selectedFiles = Array.from($event.target.files);
  }

  onDropzoneClick() {
    if (this.uploadFinished) {
      this.picUploadInput?.nativeElement.click();
    } else {
      this.addPictures();
    }
  }

  addPictures() {
    const maxWidth = 800;
    const maxHeight = 600;
    const quality = 0.8; // Tömörítési szint (0.0 - 1.0)
    this.selectedFiles.forEach(file => {
      resizeImage(file, maxWidth, maxHeight, quality)
        .then(resizedBlob => {
          const resizedFile = new File([resizedBlob], file.name, {
            type: 'image/jpg',
          });
          this.base
            .addPictures(this.userProf, resizedFile)
            .subscribe(percent => {
              this.percent = percent?.toFixed(0) as any;
              this.percent = Number(this.percent);
              if (this.percent === 100 && !this.uploadFinished) {
                this.uploadFinished = true;
                this.selectedFiles = [];
                const fileModal = this.modalRef.open(FilesModalComponent, {
                  centered: true,
                });
                fileModal.componentInstance.picturesUploaded = true;
                console.log('****SIKERS FELTÖLTÉS****');
              }
            });
        })
        .catch(err => console.log(err));
    });
  }

  deleteUserPicture(pic: any) {
    this.base.deleteUserPicture(this.userProf, pic);
  }

  ngOnDestroy(): void {
    if (this.userProfSub) this.userProfSub.unsubscribe();
    if (this.picsSub) this.picsSub.unsubscribe();
    if (this.picturesSubscription) this.picturesSubscription.unsubscribe();
  }
}
