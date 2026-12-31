export const OUTSIDE_PATH =
  /(?<![\p{L}\p{N}_.~/-])(?:~\/|\/(?:Applications|Library|System|Users|Volumes|etc|mnt|opt|root|srv|tmp|usr|var)\/|\/home\/[^\s/"'`<>()]{1,64}\/|\/private\/(?:etc|tmp|var)\/|\/app\/(?=[^\s"'`<>()]{0,400}\.[A-Za-z])|[A-Za-z]:\\)[^\s"'`<>()]{0,400}/gu;
