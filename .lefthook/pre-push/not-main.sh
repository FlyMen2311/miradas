#!/bin/sh
# Git says on stdin where each ref goes. The current branch does not: `git push origin HEAD:main` leaves from any.
while read -r _ _ remote_ref _; do
  if [ "$remote_ref" = "refs/heads/main" ]; then
    echo "Do not push to main: open a pull request (docs/git.md)."
    exit 1
  fi
done
