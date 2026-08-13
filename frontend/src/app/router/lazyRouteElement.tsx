import {
  createElement,
  lazy,
  Suspense,
  type ComponentType,
  type ReactElement,
} from "react";
import RouteLoader from "@/shared/ui/RouteLoader/RouteLoader";

type LazyModule<Props extends object> = {
  default: ComponentType<Props>;
};

export function lazyRouteElement<Props extends object = Record<string, never>>(
  load: () => Promise<LazyModule<Props>>,
  props?: Props,
  loadingMessage?: string,
): ReactElement {
  const LazyComponent = lazy(load);

  return (
    <Suspense fallback={<RouteLoader message={loadingMessage} />}>
      {createElement(LazyComponent, props ?? ({} as Props))}
    </Suspense>
  );
}
