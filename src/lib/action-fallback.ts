import { unstable_rethrow } from "next/navigation"

/**
 * 서버 액션 요청이 끊기면 화면 전체가 오류 안내로 바뀌지 않도록 대체 값을 돌려줍니다.
 * 액션의 redirect()도 거부로 전달되므로 그대로 다시 던집니다.
 */
export function actionFallback<T>(value: T) {
  return (error: unknown) => {
    unstable_rethrow(error)
    return value
  }
}
