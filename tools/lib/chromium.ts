// How every browser run here launches Chromium: on SwiftShader, never the box's GPU, which other
// projects' renders hold (the owner's rule: share the box).
export const CHROMIUM_ARGS = ["--use-angle=swiftshader", "--disable-gpu-watchdog"];
