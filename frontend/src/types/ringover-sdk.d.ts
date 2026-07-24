declare module "ringover-sdk" {
  type RingoverPosition = {
    top?: string;
    right?: string;
    bottom?: string;
    left?: string;
  };

  type RingoverOptions = {
    type?: "fixed" | "relative" | "absolute";
    size?: "big" | "medium" | "small" | "auto";
    container?: string;
    position?: RingoverPosition;
    border?: boolean;
    animation?: boolean;
    backgroundColor?: string;
    trayicon?: boolean;
    trayposition?: RingoverPosition;
  };

  type RingoverEventName =
    | "changePage"
    | "dialerReady"
    | "login"
    | "logout"
    | "ringingCall"
    | "answeredCall"
    | "hangupCall"
    | "smsSent"
    | "smsReceived";

  type RingoverEvent = {
    action: RingoverEventName;
    data: Record<string, unknown>;
  };

  export default class RingoverSDK {
    constructor(options?: RingoverOptions);

    generate(): HTMLIFrameElement | false;
    destroy(): boolean;
    checkStatus(): boolean;
    show(): boolean;
    hide(): boolean;
    toggle(display?: boolean): boolean;
    isDisplay(): boolean;
    logout(): boolean;
    reload(): boolean;
    getCurrentPage(): string | false;
    changePage(pageName: string): boolean;
    dial(numberE164: string | number, fromNumberE164?: string | number): boolean;
    sendSMS(
      toNumberE164: string | number,
      content: string,
      fromNumberE164?: string | number,
    ): boolean;
    openCallLog(callId: string): boolean;
    on(
      eventName: RingoverEventName,
      listener: (event: RingoverEvent) => void,
    ): boolean;
    off(): boolean;
  }
}
