import "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "tominds-clock": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

export {};