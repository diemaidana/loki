import { Province } from './province';

export interface Address {
  street: string;
  streetNumber?: string | null;
  floor?: string | null;
  apartment?: string | null;
  crossStreetOne?: string | null;
  crossStreetTwo?: string | null;
  city: string;
  province: Province;
  postalCode: string;
  additionalInformation?: string | null;
}