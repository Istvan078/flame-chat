export interface PublicProfile {
  displayName: string;
  profilePicture: string;
  gender: string;
  visibility: boolean;
}

export interface PrivateProfile {
  surname: string;
  firstname: string;
  email: string;
  phoneNumber: string;
  birthDate: string;
  blockedPeople: string[];
}

export type ProfileFields = Partial<PublicProfile & PrivateProfile>;

export const PUBLIC_PROFILE_FIELDS: readonly (keyof PublicProfile)[] = [
  'displayName',
  'profilePicture',
  'gender',
  'visibility',
];

export const PRIVATE_PROFILE_FIELDS: readonly (keyof PrivateProfile)[] = [
  'surname',
  'firstname',
  'email',
  'phoneNumber',
  'birthDate',
  'blockedPeople',
];
