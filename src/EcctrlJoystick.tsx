import * as THREE from "three"
import { Canvas, type ThreeElements } from "@react-three/fiber";
import React, { useEffect, useState, forwardRef, useMemo, type ReactNode, useCallback, Suspense, useId } from "react";
import { useSpring, animated } from '@react-spring/three'
import {
    createJoystickControlsStore,
    type JoystickControlsStore,
} from "./stores/useJoystickControls";

const sanitizeId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-");

type JoystickComponentProps = EcctrlJoystickProps & {
    joystickElement: HTMLDivElement | null;
    joystickControls?: JoystickControlsStore;
};

const JoystickComponents = (props: JoystickComponentProps) => {
    /**
     * Preset values/components
     */
    let joystickCenterX: number = 0
    let joystickCenterY: number = 0
    let joystickHalfWidth: number = 0
    let joystickHalfHeight: number = 0
    let joystickMaxDis: number = 0
    let joystickDis: number = 0
    let joystickAng: number = 0
    const touch1MovementVec2 = useMemo(() => new THREE.Vector2(), [])
    const joystickMovementVec2 = useMemo(() => new THREE.Vector2(), [])

    /**
     * Animation preset
     */
    const [springs, api] = useSpring(
        () => ({
            topRotationX: 0,
            topRotationY: 0,
            basePositionX: 0,
            basePositionY: 0,
            config: {
                tension: 600
            }
        })
    )

    /**
     * Joystick component geometries
     */
    const joystickBaseGeo = useMemo(() => new THREE.CylinderGeometry(2.3, 2.1, 0.3, 16), [])
    const joystickStickGeo = useMemo(() => new THREE.CylinderGeometry(0.3, 0.3, 3, 6), [])
    const joystickHandleGeo = useMemo(() => new THREE.SphereGeometry(1.4, 8, 8), [])

    /**
     * Joystick component materials
     */
    const joystickBaseMaterial = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.3 }), [])
    const joystickStickMaterial = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.3 }), [])
    const joystickHandleMaterial = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.7 }), [])

    /**
     * Joystick store setup
     */
    const joystickStore: JoystickControlsStore = props.joystickControls as JoystickControlsStore
    const setJoystick = joystickStore((state) => state.setJoystick)
    const resetJoystick = joystickStore((state) => state.resetJoystick)
    const releaseAllButtons = joystickStore((state) => state.releaseAllButtons)

    // Touch move function
    const onTouchMove = useCallback((e: TouchEvent) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const touch1 = e.targetTouches[0];

        const touch1MovementX = touch1.pageX - joystickCenterX
        const touch1MovementY = -(touch1.pageY - joystickCenterY)
        touch1MovementVec2.set(touch1MovementX, touch1MovementY)

        joystickDis = Math.min(Math.sqrt(Math.pow(touch1MovementX, 2) + Math.pow(touch1MovementY, 2)), joystickMaxDis)
        joystickAng = touch1MovementVec2.angle()
        joystickMovementVec2.set(joystickDis * Math.cos(joystickAng), joystickDis * Math.sin(joystickAng))
        const runState = joystickDis > joystickMaxDis * (props.joystickRunSensitivity ?? 0.9)

        // Apply animations
        api.start({
            topRotationX: -joystickMovementVec2.y / joystickHalfHeight,
            topRotationY: joystickMovementVec2.x / joystickHalfWidth,
            basePositionX: joystickMovementVec2.x * 0.002,
            basePositionY: joystickMovementVec2.y * 0.002,
        })

        // Pass valus to joystick store
        setJoystick(joystickDis, joystickAng, runState)
    }, [api, props.joystickRunSensitivity, setJoystick])

    // Touch end function
    const onTouchEnd = useCallback(() => {
        // Reset animations
        api.start({
            topRotationX: 0,
            topRotationY: 0,
            basePositionX: 0,
            basePositionY: 0,
        })

        // Reset joystick store values
        resetJoystick()
    }, [api, resetJoystick])

    // Reset window size function
    const onWindowResize = useCallback(() => {
        const joystickDiv = props.joystickElement
        if (!joystickDiv) return
        const rect = joystickDiv.getBoundingClientRect()
        joystickHalfWidth = rect.width / 2
        joystickHalfHeight = rect.height / 2
        joystickMaxDis = joystickHalfWidth * 0.65
        joystickCenterX = rect.x + joystickHalfWidth
        joystickCenterY = rect.y + joystickHalfHeight
    }, [props.joystickElement])

    useEffect(() => {
        const joystickDiv = props.joystickElement
        if (!joystickDiv) return

        const rect = joystickDiv.getBoundingClientRect()
        joystickHalfWidth = rect.width / 2
        joystickHalfHeight = rect.height / 2
        joystickMaxDis = joystickHalfWidth * 0.65
        joystickCenterX = rect.x + joystickHalfWidth
        joystickCenterY = rect.y + joystickHalfHeight

        joystickDiv.addEventListener("touchmove", onTouchMove, { passive: false })
        joystickDiv.addEventListener("touchend", onTouchEnd)

        window.visualViewport?.addEventListener("resize", onWindowResize)

        return () => {
            joystickDiv.removeEventListener("touchmove", onTouchMove)
            joystickDiv.removeEventListener("touchend", onTouchEnd)
            window.visualViewport?.removeEventListener("resize", onWindowResize)
        }
    }, [props.joystickElement, onTouchMove, onTouchEnd, onWindowResize])

    useEffect(() => {
        return () => {
            resetJoystick()
            releaseAllButtons()
        }
    }, [resetJoystick, releaseAllButtons])

    return (
        <Suspense fallback="null">
            <animated.group position-x={springs.basePositionX} position-y={springs.basePositionY}>
                <mesh geometry={joystickBaseGeo} material={joystickBaseMaterial} rotation={[-Math.PI / 2, 0, 0]} {...props.joystickBaseProps} />
            </animated.group>
            <animated.group rotation-x={springs.topRotationX} rotation-y={springs.topRotationY}>
                <mesh geometry={joystickStickGeo} material={joystickStickMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} {...props.joystickStickProps} />
                <mesh geometry={joystickHandleGeo} material={joystickHandleMaterial} position={[0, 0, 4]} {...props.joystickHandleProps} />
            </animated.group>
        </Suspense>
    )
}

type ButtonComponentProps = EcctrlJoystickProps & {
    buttonElement: HTMLDivElement | null;
    joystickControls?: JoystickControlsStore;
};

const ButtonComponents = ({ buttonNumber = 1, ...props }: ButtonComponentProps) => {
    /**
    * Button component geometries
    */
    const buttonLargeBaseGeo = useMemo(() => new THREE.CylinderGeometry(1.1, 1, 0.3, 16), [])
    const buttonSmallBaseGeo = useMemo(() => new THREE.CylinderGeometry(0.9, 0.8, 0.3, 16), [])
    const buttonTop1Geo = useMemo(() => new THREE.CylinderGeometry(0.9, 0.9, 0.5, 16), [])
    const buttonTop2Geo = useMemo(() => new THREE.CylinderGeometry(0.9, 0.9, 0.5, 16), [])
    const buttonTop3Geo = useMemo(() => new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), [])
    const buttonTop4Geo = useMemo(() => new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), [])
    const buttonTop5Geo = useMemo(() => new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), [])

    /**
    * Button component materials
    */
    const buttonBaseMaterial = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.3 }), [])
    const buttonTop1Material = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.5 }), [])
    const buttonTop2Material = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.5 }), [])
    const buttonTop3Material = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.5 }), [])
    const buttonTop4Material = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.5 }), [])
    const buttonTop5Material = useMemo(() => new THREE.MeshNormalMaterial({ transparent: true, opacity: 0.5 }), [])

    /**
    * Animation preset
    */
    const [springs, api] = useSpring(
        () => ({
            buttonTop1BaseScaleY: 1,
            buttonTop1BaseScaleXAndZ: 1,
            buttonTop2BaseScaleY: 1,
            buttonTop2BaseScaleXAndZ: 1,
            buttonTop3BaseScaleY: 1,
            buttonTop3BaseScaleXAndZ: 1,
            buttonTop4BaseScaleY: 1,
            buttonTop4BaseScaleXAndZ: 1,
            buttonTop5BaseScaleY: 1,
            buttonTop5BaseScaleXAndZ: 1,
            config: {
                tension: 600
            }
        })
    )

    /**
    * Button store setup
    */
    const joystickStore: JoystickControlsStore = props.joystickControls as JoystickControlsStore
    const pressButton1 = joystickStore((state) => state.pressButton1)
    const pressButton2 = joystickStore((state) => state.pressButton2)
    const pressButton3 = joystickStore((state) => state.pressButton3)
    const pressButton4 = joystickStore((state) => state.pressButton4)
    const pressButton5 = joystickStore((state) => state.pressButton5)
    const releaseAllButtons = joystickStore((state) => state.releaseAllButtons)

    // Pointer down function
    const onPointerDown = (number: number) => {
        switch (number) {
            case 1:
                pressButton1()
                api.start({
                    buttonTop1BaseScaleY: 0.5,
                    buttonTop1BaseScaleXAndZ: 1.15,
                })
                break;
            case 2:
                pressButton2()
                api.start({
                    buttonTop2BaseScaleY: 0.5,
                    buttonTop2BaseScaleXAndZ: 1.15,
                })
                break;
            case 3:
                pressButton3()
                api.start({
                    buttonTop3BaseScaleY: 0.5,
                    buttonTop3BaseScaleXAndZ: 1.15,
                })
                break;
            case 4:
                pressButton4()
                api.start({
                    buttonTop4BaseScaleY: 0.5,
                    buttonTop4BaseScaleXAndZ: 1.15,
                })
                break;
            case 5:
                pressButton5()
                api.start({
                    buttonTop5BaseScaleY: 0.5,
                    buttonTop5BaseScaleXAndZ: 1.15,
                })
                break;
            default:
                break;
        }
    }

    // Pointer up function
    const onPointerUp = useCallback(() => {
        releaseAllButtons();
        api.start({
            buttonTop1BaseScaleY: 1,
            buttonTop1BaseScaleXAndZ: 1,
            buttonTop2BaseScaleY: 1,
            buttonTop2BaseScaleXAndZ: 1,
            buttonTop3BaseScaleY: 1,
            buttonTop3BaseScaleXAndZ: 1,
            buttonTop4BaseScaleY: 1,
            buttonTop4BaseScaleXAndZ: 1,
            buttonTop5BaseScaleY: 1,
            buttonTop5BaseScaleXAndZ: 1,
        })
    }, [api, releaseAllButtons])

    useEffect(() => {
        const buttonDiv = props.buttonElement
        if (!buttonDiv) return
        buttonDiv.addEventListener("pointerup", onPointerUp)

        return () => {
            buttonDiv.removeEventListener("pointerup", onPointerUp)
        }
    }, [props.buttonElement, onPointerUp])

    useEffect(() => {
        return () => {
            releaseAllButtons()
        }
    }, [releaseAllButtons])

    return (
        <Suspense fallback="null">
            {/* Button 1 */}
            {buttonNumber > 0 &&
                <animated.group
                    scale-x={springs.buttonTop1BaseScaleXAndZ}
                    scale-y={springs.buttonTop1BaseScaleY}
                    scale-z={springs.buttonTop1BaseScaleXAndZ}
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={props.buttonGroup1Position || (buttonNumber === 1 ? [0, 0, 0] : [2, 1, 0])}>
                    <mesh geometry={buttonLargeBaseGeo} material={buttonBaseMaterial} {...props.buttonLargeBaseProps} onPointerDown={() => onPointerDown(1)} />
                    <mesh geometry={buttonTop1Geo} material={buttonTop1Material} position={[0, -0.3, 0]} {...props.buttonTop1Props} />
                </animated.group>}
            {/* Button 2 */}
            {buttonNumber > 1 &&
                <animated.group
                    scale-x={springs.buttonTop2BaseScaleXAndZ}
                    scale-y={springs.buttonTop2BaseScaleY}
                    scale-z={springs.buttonTop2BaseScaleXAndZ}
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={props.buttonGroup2Position || [0.5, -1.3, 0]}>
                    <mesh geometry={buttonLargeBaseGeo} material={buttonBaseMaterial} {...props.buttonLargeBaseProps} onPointerDown={() => onPointerDown(2)} />
                    <mesh geometry={buttonTop2Geo} material={buttonTop2Material} position={[0, -0.3, 0]} {...props.buttonTop2Props} />
                </animated.group>}
            {/* Button 3 */}
            {buttonNumber > 2 &&
                <animated.group
                    scale-x={springs.buttonTop3BaseScaleXAndZ}
                    scale-y={springs.buttonTop3BaseScaleY}
                    scale-z={springs.buttonTop3BaseScaleXAndZ}
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={props.buttonGroup3Position || [-1, 1, 0]}>
                    <mesh geometry={buttonSmallBaseGeo} material={buttonBaseMaterial} {...props.buttonSmallBaseProps} onPointerDown={() => onPointerDown(3)} />
                    <mesh geometry={buttonTop3Geo} material={buttonTop3Material} position={[0, -0.3, 0]} {...props.buttonTop3Props} />
                </animated.group>}
            {/* Button 4 */}
            {buttonNumber > 3 &&
                <animated.group
                    scale-x={springs.buttonTop4BaseScaleXAndZ}
                    scale-y={springs.buttonTop4BaseScaleY}
                    scale-z={springs.buttonTop4BaseScaleXAndZ}
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={props.buttonGroup4Position || [-2, -1.3, 0]}>
                    <mesh geometry={buttonSmallBaseGeo} material={buttonBaseMaterial} {...props.buttonSmallBaseProps} onPointerDown={() => onPointerDown(4)} />
                    <mesh geometry={buttonTop4Geo} material={buttonTop4Material} position={[0, -0.3, 0]} {...props.buttonTop4Props} />
                </animated.group>}
            {/* Button 5 */}
            {buttonNumber > 4 &&
                <animated.group
                    scale-x={springs.buttonTop5BaseScaleXAndZ}
                    scale-y={springs.buttonTop5BaseScaleY}
                    scale-z={springs.buttonTop5BaseScaleXAndZ}
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={props.buttonGroup5Position || [0.4, 2.9, 0]}>
                    <mesh geometry={buttonSmallBaseGeo} material={buttonBaseMaterial} {...props.buttonSmallBaseProps} onPointerDown={() => onPointerDown(5)} />
                    <mesh geometry={buttonTop5Geo} material={buttonTop5Material} position={[0, -0.3, 0]} {...props.buttonTop5Props} />
                </animated.group>}
        </Suspense>
    )
}

export const EcctrlJoystick = forwardRef<HTMLDivElement, EcctrlJoystickProps>((props, ref) => {
    const [joystickElement, setJoystickElement] = useState<HTMLDivElement | null>(null)
    const [buttonElement, setButtonElement] = useState<HTMLDivElement | null>(null)
    const joystickId = useId()
    const buttonId = useId()
    const resolvedJoystickId = props.joystickDomId ?? `ecctrl-joystick-${sanitizeId(joystickId)}`
    const resolvedButtonId = props.buttonDomId ?? `ecctrl-button-${sanitizeId(buttonId)}`

    const setWrapperRef = useCallback((node: HTMLDivElement | null) => {
        if (typeof ref === "function") {
            ref(node)
        } else if (ref) {
            ref.current = node
        }
    }, [ref])

    const setJoystickRef = useCallback((node: HTMLDivElement | null) => {
        setJoystickElement(node)
    }, [])

    const setButtonRef = useCallback((node: HTMLDivElement | null) => {
        setButtonElement(node)
    }, [])
    // Create a per-instance joystick store when one is not provided.
    const defaultJoystickControlsStore = useMemo(() => createJoystickControlsStore(), [])
    const joystickWrapperStyle: React.CSSProperties = {
        userSelect: "none",
        MozUserSelect: "none",
        WebkitUserSelect: "none",
        msUserSelect: "none",
        touchAction: "none",
        pointerEvents: "none",
        overscrollBehavior: "none",
        position: 'fixed',
        zIndex: '9999',
        height: props.joystickHeightAndWidth || '200px',
        width: props.joystickHeightAndWidth || '200px',
        left: props.joystickPositionLeft || '0',
        bottom: props.joystickPositionBottom || '0',
    }

    const buttonWrapperStyle: React.CSSProperties = {
        userSelect: "none",
        MozUserSelect: "none",
        WebkitUserSelect: "none",
        msUserSelect: "none",
        touchAction: "none",
        pointerEvents: "none",
        overscrollBehavior: "none",
        position: 'fixed',
        zIndex: '9999',
        height: props.buttonHeightAndWidth || '200px',
        width: props.buttonHeightAndWidth || '200px',
        right: props.buttonPositionRight || '0',
        bottom: props.buttonPositionBottom || '0',
    }

    return (
        <div ref={setWrapperRef}>
            <div
                id={resolvedJoystickId}
                ref={setJoystickRef}
                style={joystickWrapperStyle}
                onContextMenu={(e) => e.preventDefault()}
            >
                <Canvas
                    shadows
                    orthographic
                    camera={{
                        zoom: props.joystickCamZoom || 26,
                        position: props.joystickCamPosition || [0, 0, 50],
                    }}
                >
                    <JoystickComponents {...props} joystickElement={joystickElement} joystickControls={props.joystickControls ?? defaultJoystickControlsStore} />
                    {props.children}
                </Canvas>
            </div>
            {
                props.buttonNumber !== 0 &&
                <div
                    id={resolvedButtonId}
                    ref={setButtonRef}
                    style={buttonWrapperStyle}
                    onContextMenu={(e) => e.preventDefault()}
                >
                    <Canvas
                        shadows
                        orthographic
                        camera={{
                            zoom: props.buttonCamZoom || 26,
                            position: props.buttonCamPosition || [0, 0, 50],
                        }}>
                        <ButtonComponents {...props} buttonElement={buttonElement} joystickControls={props.joystickControls ?? defaultJoystickControlsStore} />
                        {props.children}
                    </Canvas>
                </div>
            }
        </div>
    )
})

export type EcctrlJoystickProps = {
    // Joystick props
    children?: ReactNode;
    joystickControls?: JoystickControlsStore;
    joystickRunSensitivity?: number;
    joystickPositionLeft?: number;
    joystickPositionBottom?: number;
    joystickHeightAndWidth?: number;
    joystickCamZoom?: number;
    joystickCamPosition?: [x: number, y: number, z: number];
    joystickBaseProps?: ThreeElements['mesh'];
    joystickStickProps?: ThreeElements['mesh'];
    joystickHandleProps?: ThreeElements['mesh'];
    joystickDomId?: string;

    // Touch buttons props
    buttonNumber?: number;
    buttonPositionRight?: number;
    buttonPositionBottom?: number;
    buttonHeightAndWidth?: number;
    buttonCamZoom?: number;
    buttonCamPosition?: [x: number, y: number, z: number];
    buttonGroup1Position?: [x: number, y: number, z: number];
    buttonGroup2Position?: [x: number, y: number, z: number];
    buttonGroup3Position?: [x: number, y: number, z: number];
    buttonGroup4Position?: [x: number, y: number, z: number];
    buttonGroup5Position?: [x: number, y: number, z: number];
    buttonLargeBaseProps?: ThreeElements['mesh'];
    buttonSmallBaseProps?: ThreeElements['mesh'];
    buttonTop1Props?: ThreeElements['mesh'];
    buttonTop2Props?: ThreeElements['mesh'];
    buttonTop3Props?: ThreeElements['mesh'];
    buttonTop4Props?: ThreeElements['mesh'];
    buttonTop5Props?: ThreeElements['mesh'];
    buttonDomId?: string;
};
