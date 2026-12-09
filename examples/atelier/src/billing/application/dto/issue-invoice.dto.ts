import { IsInt, IsString, Min, MinLength } from 'class-validator';

export class IssueInvoiceDto {
  @IsString()
  @MinLength(1)
  customerName!: string;

  @IsInt()
  @Min(0)
  totalCents!: number;
}
