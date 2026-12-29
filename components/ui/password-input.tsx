"use client";

import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { Input, type InputProps } from "./input";

type PasswordInputProps = Omit<InputProps, "type" | "icon" | "trailing"> & {
  defaultVisible?: boolean;
};

export function PasswordInput({
  defaultVisible = false,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(defaultVisible);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      icon={LockKeyhole}
      trailing={
        <button
          type="button"
          disabled={props.disabled}
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
          className="focus-ring -my-px -mr-2 flex h-control w-control shrink-0 items-center justify-center rounded-tile"
        >
          <Icon aria-hidden className="size-6" strokeWidth={1.75} />
        </button>
      }
    />
  );
}
