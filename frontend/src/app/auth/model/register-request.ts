import { Address } from '../../model/address';
import { SocialNumberType } from '../../model/social-number-type';

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  documentType: SocialNumberType;
  documentNumber: string;
  phoneNumber?: string;
  address?: Address;
}