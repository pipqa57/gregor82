"use client";

import { useEffect } from "react";

import { useThree } from "@react-three/fiber";

import {
  registerRendererLifecycle,
} from "@/lib/graphics/lifecycle";

export function RendererLifecycle() {
  const renderer = useThree(
    (state) => state.gl,
  );

  useEffect(() => {
    return registerRendererLifecycle(
      renderer.domElement,
    );
  }, [renderer]);

  return null;
}
