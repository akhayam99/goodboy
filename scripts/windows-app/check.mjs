export const check = ({ isTrue, problem }) => {
  if (!isTrue) {
    throw new Error(problem);
  }
};
