// Fail promptly when the runner cannot start npm or write the install.
// Preserve the retry budget for registry errors, including a newly
// published version whose tarball is not available yet.
export function isLocalInstallFailure(error) {
  if (error?.syscall === "spawn npm") {
    return ["ENOENT", "ENOTDIR", "EACCES"].includes(error.code);
  }
  return /^npm (?:error|ERR!) code (?:EROFS|EACCES)[ \t]*\r?$/m.test(error?.stderr ?? "");
}
