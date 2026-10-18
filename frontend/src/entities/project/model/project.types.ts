export type Project = {
  id: string;
  name: string;
  slug: string;
  status: string;
  callingMode: "fake_softphone" | "browser_recording";
};
