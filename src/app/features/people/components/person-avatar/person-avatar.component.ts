import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';

@Component({
  selector: 'app-person-avatar',
  templateUrl: './person-avatar.component.html',
  styleUrl: './person-avatar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonAvatarComponent {
  readonly name = input('');
  readonly photo = input('');

  readonly failedPhoto = signal<string | null>(null);

  readonly showPhoto = computed(
    () => !!this.photo() && this.failedPhoto() !== this.photo(),
  );

  readonly initials = computed(() =>
    this.name()
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join(''),
  );
}
