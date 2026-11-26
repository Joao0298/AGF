import re
from typing import Annotated, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator


RegistrationName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=255)
]


def normalize_cnpj(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if len(digits) != 14 or len(set(digits)) == 1:
        raise ValueError("Informe um CNPJ válido.")

    for expected_digit, weights in zip(
        digits[-2:],
        ([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]),
    ):
        base = digits[: len(weights)]
        remainder = sum(int(number) * weight for number, weight in zip(base, weights)) % 11
        calculated_digit = "0" if remainder < 2 else str(11 - remainder)
        if calculated_digit != expected_digit:
            raise ValueError("Informe um CNPJ válido.")

    return digits


class UserResponse(BaseModel):
    id: UUID
    name: str
    email: EmailStr
    role: str
    company_id: UUID = Field(serialization_alias="companyId")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class RegisterRequest(BaseModel):
    name: RegistrationName
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    password_confirmation: str = Field(alias="passwordConfirmation", min_length=12, max_length=128)
    company_name: RegistrationName = Field(alias="companyName")
    cnpj: str = Field(min_length=14, max_length=18)

    model_config = ConfigDict(populate_by_name=True)

    @model_validator(mode="after")
    def validate_registration(self) -> Self:
        if self.password != self.password_confirmation:
            raise ValueError("As senhas informadas não coincidem.")
        if not re.search(r"[a-z]", self.password) or not re.search(r"[A-Z]", self.password):
            raise ValueError("A senha deve conter letras maiúsculas e minúsculas.")
        if not re.search(r"\d", self.password) or not re.search(r"[^A-Za-z0-9]", self.password):
            raise ValueError("A senha deve conter números e símbolos.")
        self.cnpj = normalize_cnpj(self.cnpj)
        self.email = self.email.lower()
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @model_validator(mode="after")
    def normalize_email(self) -> Self:
        self.email = self.email.lower()
        return self


class TokenResponse(BaseModel):
    token: str
    user: UserResponse


class CompanyResponse(BaseModel):
    id: UUID
    name: str
    cnpj: str

    model_config = ConfigDict(from_attributes=True)
