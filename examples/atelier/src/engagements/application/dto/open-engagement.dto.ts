import { IsString, MinLength } from 'class-validator';

export class OpenEngagementDto {
  @IsString()
  @MinLength(1)
  name!: string;
}
