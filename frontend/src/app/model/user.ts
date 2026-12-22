import { AccountStatus } from "./account-status";
import { Address } from "./address";
import { SocialNumberType } from "./social-number-type";

export interface User {
    uuid: string;
    firstName: string;
    lastName: string;
    email: string;
    documentType: SocialNumberType;
    documentNumber: string;
    address: Address | null;
    status: AccountStatus;
    emailVerified: boolean;
    phoneNumber: string | null;
    createdAt: string;
}
