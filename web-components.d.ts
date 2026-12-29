import "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "anyone-clock": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

export {};