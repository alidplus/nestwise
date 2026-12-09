import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'atelier:public';

export const Public = () => SetMetadata(IS_PUBLIC, true);
