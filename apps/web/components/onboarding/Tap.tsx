"use client";
import { useEffect, useState, type ReactNode } from "react";

/**
 * A button that gives a light tick on iPhones too. Safari has no vibration for websites, but a real switch ticks when a finger
 * flips it, so on iPhones an invisible switch lies over the button and passes the tap on. Everywhere else: a plain button.
 */
export function Tap({ onTap, children, className, wrap, ...rest }: { onTap: () => void; children: ReactNode; className?: string; wrap?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const [iphone, setIphone] = useState(false);
  useEffect(() => setIphone(/iPhone/.test(navigator.userAgent)), []);
  return (
    <span className={`relative block ${wrap ?? ""}`}>
      <button type="button" onClick={onTap} className={className} {...rest}>
        {children}
      </button>
      {iphone && !rest.disabled && <input type="checkbox" {...{ switch: "" }} aria-hidden tabIndex={-1} onChange={onTap} className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-[0.01]" />}
    </span>
  );
}
