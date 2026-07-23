import { IsNotEmpty, IsString } from "class-validator";

export class UpdateLeadsStatusDto {
    @IsString()
    @IsNotEmpty()
    newStatus!: string;
}