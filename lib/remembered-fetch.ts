/** Files that are asked for once and kept. */

export async function load(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered with ${response.status}`);
  return response;
}

/** Keeps each answer; a failure is asked for again next time. */
export function remembered<T>(ask: (key: string) => Promise<T>): (key: string) => Promise<T> {
  const answers = new Map<string, Promise<T>>();
  return key => {
    let answer = answers.get(key);
    if (!answer) {
      answer = ask(key).catch(error => {
        answers.delete(key);
        throw error;
      });
      answers.set(key, answer);
    }
    return answer;
  };
}
