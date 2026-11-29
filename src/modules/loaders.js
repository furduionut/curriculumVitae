    import * as THREE       from "three";
    import { GLTFLoader }   from "three/examples/jsm/Addons.js";
    import { DRACOLoader }  from "three/examples/jsm/Addons.js";
    import { FontLoader }   from "three/examples/jsm/Addons.js";
    import { TextGeometry } from "three/examples/jsm/Addons.js";
    import { ScrollTrigger } from "gsap/ScrollTrigger";
    import { gsap }         from "gsap";
    import { GUI }          from "dat.gui";
    
    import { styles } from "./styles.js";
    import { domain as dom } from "./domain.js";
    import { materials } from "./materials.js";
    import { ContextSceneManager } from "./contextScene.js";
    import { attachCommonSceneAnimations } from "./commonScene.js";
    import { createUnlitMaterial } from './selectiveLighting.js';
    import { addContourLines } from './3Dcontour.js';

    /* DEVICE PROFILES — shared by loaders and scripts.js.
       Compact portrait: no contextual GLBs, alternate layout.
       Landscape and wide tablets: original scene assets. */
    export const isTouchDevice = window.matchMedia(
        '(pointer: coarse) and (hover: none)'
    ).matches;
    export const compactPortraitMedia = window.matchMedia(
        '(max-width: 900px) and (orientation: portrait) and (pointer: coarse) and (hover: none)'
    );
    export const isCompactPortrait = compactPortraitMedia.matches;
    export const isPhone = isTouchDevice &&
        Math.min(window.screen.width, window.screen.height) <= 600;
    export const useSwipeNavigation = isPhone || isCompactPortrait;


    
    const infoSection = document.querySelector('.informations')
    const distance = infoSection.getBoundingClientRect().top + window.scrollY;
    const distance1 = distance;
    const distance2 = distance1/2;
    const distance3 = distance1/4;
    const pageHeight = document.documentElement.scrollHeight;
    const distToPage = `${parseInt(distance1 / pageHeight * 100)}%`;

    const manager = new THREE.LoadingManager();
          manager.onStart = () => {
              console.log("Loading started");
          };
          
          manager.onProgress = (url, itemsLoaded, itemsTotal) => {
            const percent = Math.floor((itemsLoaded / itemsTotal) * 100);
            const barFill = document.getElementById("loading-bar-fill");
            if (barFill) barFill.style.width = percent + "%";
        };
        
        // When everything is loaded
        manager.onLoad = () => {
            console.log("All assets loaded");
            hideLoadingPage();
        };

    const gltfLoader = new GLTFLoader(manager);
    const dracoLoader = new DRACOLoader(manager);
    const textureLoader = new THREE.TextureLoader(manager);
    const fontLoader = new FontLoader(manager);

    dracoLoader.setDecoderPath('./utils/draco/');
    gltfLoader.setDRACOLoader(dracoLoader);

    let currentBuilding
    let currentModel
    let currentLogo
    let currentPageLayout = null;
    let clearCommonSceneAnimations = null;
    let contextManager = null;
    let projectLoadVersion = 0;

    function changeLanguage         (language) {
        };

    function changeDescription      (description) {
        };

    function changePageTheme        () {
        };

    function animateBuilding        (model) {
        gsap.registerPlugin(ScrollTrigger);
        let sceneTimeline = gsap.timeline(
            {scrollTrigger: {
                trigger: '.viewport',
                start: "15% 5%",
                end: "85% 35%",
                markers: false,
                toggleActions: "play none reverse pause"
            }});

        sceneTimeline.fromTo(
            model.position,
            {x: model.position.x},
            {x: 2, duration: 1, ease: "power4.out"
            });

        sceneTimeline.fromTo(
            model.scale,
            {x: model.scale.x},
            {x: .01, duration: .1, ease: "power4.out"
            });

        sceneTimeline.fromTo(
            model.scale,
            {y: model.scale.y},
            {y: .01, duration: .1, ease: "power4.out"
            });

        sceneTimeline.fromTo(
            model.scale,
            {z: model.scale.z},
            {z: .01, duration: .1, ease: "power4.out"
            });
        };

    function applyLogoMaterials     (model) {
        const purple = materials.lightBulbDiffuse;
        const glassPurple = materials.glassPurple;

        model.traverse((child) => {
            if (!child.isMesh) return;

            const name = child.name.toLowerCase();

            const isArchSegment =
                name.startsWith("archmov");

            const isArchSegment2 =
                name.startsWith('archmesh');

            const isItizerSegment2 =
                name.startsWith('itizermesh')

            const isItizerSegment =
                name.startsWith("itizermov");

            if (isArchSegment || isItizerSegment) {
                child.material = glassPurple.clone();
                child.castShadow = false;
                child.receiveShadow = false;
                child.renderOrder = 3;
                child.material.needsUpdate = true;
                return;
            }

            if (isArchSegment2 || isItizerSegment2) {
                child.material = glassPurple.clone();
                child.castShadow = false;
                child.receiveShadow = false;
                child.renderOrder = 3;
                child.material.needsUpdate = true;

                return;
            }

            if (name === "bec" || name === 'lightbulbmesh.001') {
                child.material = materials.glassEmmisive.clone();
                child.renderOrder = 1;
                child.frustumCulled = false;
                child.material.needsUpdate = true;

                return;
            }


                if (name === "traseu" || name === "bodymesh.001") {

                    // Smooth lighting across existing vertices
                    child.geometry.computeVertexNormals();

                    child.material = materials.tube;
                    child.renderOrder = 1;
                    child.material.needsUpdate = true;
                }

        });
        };

    function createLoadingPage      () {
            const loading = document.createElement('div');
            loading.id = 'loading-page';
            loading.style.cssText = `
                position: fixed;
                inset: 0;
                background: ${styles.color1};
                display: flex;
                align-items: center;
                justify-content: center;
                flex-direction: column;
                z-index: 9999;
                transition: opacity .6s ease;
            `;
        
            // LOGO
            const logo = document.createElement('img');
            logo.src = './assets/images/firmLogoAnimated.gif';
            logo.style.cssText = `
                width: 120px;
                opacity: .95;
                transition: transform 1s ease;
                margin-bottom: 10px;   /* smaller gap */
            `;
        
            // LOADING BAR (closer to logo)
            const barContainer = document.createElement('div');
            barContainer.style.cssText = `
                width: 72px;
                height: 8px;
                background: rgba(255,255,255,0.3);
                border-radius: 6px;
                overflow: hidden;
                margin-top: -20px;     /* ← moves bar closer to logo */
            `;
        
            const barFill = document.createElement('div');
            barFill.id = "loading-bar-fill";
            barFill.style.cssText = `
                width: 0%;
                height: 100%;
                background: white;
                transition: width .3s ease;
            `;
        
            barContainer.appendChild(barFill);
            loading.appendChild(logo);
            loading.appendChild(barContainer);
            document.body.appendChild(loading);
        
            // Rotate logo
            setInterval(() => {
                logo.style.transform = `rotate(360deg)`;
            }, 1500);
        };
           
    function hideLoadingPage        () {
        const loading = document.getElementById('loading-page');
        if (!loading) return;
        loading.style.opacity = '0';
        setTimeout(() => loading.remove(), 600);
        };

    function loadingInformations    (name, about, type, style){
        const informations       = dom.abouts;

        const clasifications     = document.createElement('div');
        
        const title              = document.createElement('h2');
        title.textContent        = name;
        
        const category           = document.createElement('p');
        category.textContent     = `Type: ${type}`;

        const archType           = document.createElement('p');
        archType.textContent     = `Style: ${style}`;

        const description        = document.createElement('p');
        description.textContent  = `${about}`;
        };

    function loadingIndicators      (dom){
        const main                  = document.querySelector('.main');
        const scrollIndicator       = document.createElement('div');
        const scrollText            = document.createElement('div');

        scrollText.textContent      = isTouchDevice ? 'swipe' : 'scroll';

        scrollIndicator.className   = 'scroll-indicator';
        scrollText.className        = 'scroll-text';

        scrollText.style.fontSize   = '2em';

        scrollIndicator.id          = 'scroll-indicator';

        scrollIndicator.appendChild(scrollText);
        main.appendChild(scrollIndicator);
        };

    function loading3DText          (scene, text) {
            gsap.registerPlugin(ScrollTrigger);
            fontLoader.load('assets/fonts/arialRegular.json', font => {
        
                const chars = text.split("");
                let offsetX = 7.5;
                let typingTL = gsap.timeline({
                    scrollTrigger: {
                        trigger: '.viewport2',
                        start: "70% 15%",
                        end: "100% 15%",
                        markers: false,
                        toggleActions: "play none reverse reset"
                    }
                });
        
                chars.forEach((char, i) => {
        
                    const geo = new TextGeometry(char, {
                        font,
                        size: 200,
                        height: 0.05
                    });
        
                    geo.computeBoundingBox();
                    const width = geo.boundingBox.max.x - geo.boundingBox.min.x;
        
                    const mat = new THREE.MeshStandardMaterial({
                        color: 'white',
                        transparent: true,
                        opacity: 0
                    });
        
                    mat.depthWrite = true;
                    mat.depthTest = false;
        
                    const letter = new THREE.Mesh(geo, mat);
        
                    letter.scale.set(.01, .01, .01);
                    letter.position.set(-12.75, -10, 7.5);
                    letter.rotation.x = -Math.PI/2;
                    letter.translateX(offsetX);
                    
                    offsetX += width * 0.011;
        
                    scene.add(letter);
        
                    typingTL.to(letter, { visible: true, duration: 0 }, i * 0.2);
        
                    typingTL.fromTo(letter.material,
                        { opacity: 0 },
                        { opacity: 1, duration: 0.6, ease: "power2.out", delay: 2.5 },
                        i * 0.1
                    );
        
                    typingTL.fromTo(letter.position,
                        { y: -0.5 },
                        { y: 3, duration: 0.6, ease: "back.out(2)", delay: 2.5 },
                        i * 0.1
                    );
                });
            });
        };

    function loading2DText          (dom, text, delay = 100) {
        
        const element = document.createElement("div");
        dom.appendChild(element);
        
        const letters = Array.from(text); // Handles emoji and other Unicode characters
        let index = 0;
        
        function showNextLetter() {
            if (index >= letters.length) return;
        
            element.textContent += letters[index++];
            setTimeout(showNextLetter, delay);
        }
        
        showNextLetter();
        return element;
        }
        
    /* PERSISTENT SCENE — context is never requested in compact portrait.
       Mobile layout contains the existing desk, picture frame, lamp and light,
       at their mobile-specific exported positions. The old mobilePicture.glb
       remains a fallback until the new full mobile layout is exported. */
    function loadingNeighbor(scene, light, building, material) {
        if (!isCompactPortrait && !contextManager) {
            contextManager = new ContextSceneManager(scene, gltfLoader);
            contextManager.preload().then(results => {
                const failed = results.filter(result => result.status === 'rejected');
                if (failed.length) {
                    console.error(`[ContextScene] ${failed.length}/3 context GLBs failed to load. Verify context_B.glb, context_C.glb and context_S.glb in public/assets/meshes/mainScene/.`);
                }
            });
        }
        if (currentPageLayout) return;

        const mobileLayoutPath = './assets/meshes/mainScene/pageLayout_Mobile.glb';
        

        function initializeLayout(root) {
            root.name = 'pageLayout';
            root.position.set(0, 0, 0);
            root.scale.setScalar(0.1); // retain existing Blender-to-scene scale
            currentPageLayout = root;
            scene.add(root);
            clearCommonSceneAnimations?.();
            clearCommonSceneAnimations = attachCommonSceneAnimations(root, material);
        }

        function loadOriginalLayout(useMobilePortrait = false) {
            gltfLoader.load(building, gltf => {
                const root = gltf.scene;
                if (!useMobilePortrait) {
                    initializeLayout(root);
                    return;
                }

                gltfLoader.load(mobilePicturePath, pictureGltf => {
                    const mobilePicture = pictureGltf.scene;
                    let hasPictureFrame = false;
                    mobilePicture.traverse(child => {
                        if (child.isMesh && child.name.toLowerCase().includes('pictureframe')) {
                            hasPictureFrame = true;
                        }
                    });
                    if (hasPictureFrame) {
                        const oldPictures = [];
                        root.traverse(child => {
                            if (child !== root && child.name.toLowerCase().includes('pictureframe')) {
                                oldPictures.push(child);
                            }
                        });
                        oldPictures.forEach(child => child.removeFromParent());
                        root.add(mobilePicture);
                    } else {
                        console.warn('[Scene] Mobile pictureFrame mesh not found; keeping original portrait.');
                    }
                    initializeLayout(root);
                }, undefined, error => {
                    console.warn('[Scene] Mobile portrait unavailable; keeping original layout.', error);
                    initializeLayout(root);
                });
            }, undefined, error => {
                console.error('[Scene] Failed to load persistent pageLayout.glb:', building, error);
            });
        }

        if (isCompactPortrait) {
            gltfLoader.load(mobileLayoutPath, gltf => {
                initializeLayout(gltf.scene);
            }, undefined, error => {
                console.warn('[Scene] Mobile layout unavailable; using original layout with mobile portrait.', error);
                loadOriginalLayout(true);
            });
        } else {
            loadOriginalLayout();
        }
    }

    function preventReload          () {
        if (isTouchDevice) return;
        if (window.scrollY < 1) {
        window.scrollTo({
            top: 1,
            behavior: "instant"
        });
        }};
    
    function hideScollIndicator     () {
        if (window.scrollY >= 1500) {
        const scrollIndicator = document.getElementById('scroll-indicator');
        if (scrollIndicator) {
            scrollIndicator.innerHTML = '';
            scrollIndicator.style.display = 'none';}
        }};

    function loadingPressIndicator  (dom) {
        const elements = Array.isArray(dom) || dom instanceof NodeList ? dom : [dom];
        let on = false;
    
        const interval = setInterval(() => {
            on = !on;
            elements.forEach(el => {
                el.style.outline = on ? "3px solid #c85356" : "none";
                el.style.borderRadius = "1.5em";
            });
        }, 200);
    
        setTimeout(() => {
            clearInterval(interval);
            elements.forEach(el => {
                el.style.outline = "none";
                el.style.borderRadius = "1.5em";
                el.style.zIndex = '999';
            });
        }, 2000);
        };
        
    function loadingVersion         (stage, version) {
        const bar = document.createElement("div");
        bar.className = "project-bar";
        bar.innerHTML = `
            <span class="project-stage">${stage}</span>
            <span class="project-version">#${version}</span>
        `;
        document.body.appendChild(bar);
        };
        
    function loadingScroll          (scrollY) {
        window.scrollTo({ top: scrollY, behavior: "smooth" });
        };

    function applyFilter            (texture, color, strength, mode) {

        const overlayColor = new THREE.Color(color);
    
        return new THREE.ShaderMaterial({
            uniforms: {
                map:      { value: texture },
                overlay:  { value: overlayColor },
                strength: { value: strength },
                mode:     { value: mode }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D map;
                uniform vec3 overlay;
                uniform float strength;
                uniform int mode;
                varying vec2 vUv;
    
                // -----------------------------
                // Basic Blend Modes
                // -----------------------------
    
                vec3 blendMultiply(vec3 base, vec3 blend) {
                    return base * blend;
                }
    
                vec3 blendScreen(vec3 base, vec3 blend) {
                    return 1.0 - (1.0 - base) * (1.0 - blend);
                }
    
                vec3 blendOverlay(vec3 base, vec3 blend) {
                    return vec3(
                        base.r < 0.5 ? (2.0 * base.r * blend.r) : (1.0 - 2.0 * (1.0 - base.r) * (1.0 - blend.r)),
                        base.g < 0.5 ? (2.0 * base.g * blend.g) : (1.0 - 2.0 * (1.0 - base.g) * (1.0 - blend.g)),
                        base.b < 0.5 ? (2.0 * base.b * blend.b) : (1.0 - 2.0 * (1.0 - base.b) * (1.0 - blend.b))
                    );
                }
    
                vec3 blendSoftLight(vec3 base, vec3 blend) {
                    return mix(
                        base - (1.0 - 2.0 * blend) * base * (1.0 - base),
                        base + (2.0 * blend - 1.0) * (sqrt(base) - base),
                        step(0.5, blend)
                    );
                }
    
                vec3 blendHardLight(vec3 base, vec3 blend) {
                    return blendOverlay(blend, base);
                }
    
                vec3 blendColorDodge(vec3 base, vec3 blend) {
                    return base / (1.0 - blend);
                }
    
                vec3 blendColorBurn(vec3 base, vec3 blend) {
                    return 1.0 - (1.0 - base) / blend;
                }
    
                vec3 blendLinearDodge(vec3 base, vec3 blend) {
                    return base + blend;
                }
    
                vec3 blendLinearBurn(vec3 base, vec3 blend) {
                    return base + blend - 1.0;
                }
    
                vec3 blendVividLight(vec3 base, vec3 blend) {
                    return vec3(
                        blend.r < 0.5 ? (1.0 - (1.0 - base.r) / (2.0 * blend.r)) : (base.r / (2.0 * (1.0 - blend.r))),
                        blend.g < 0.5 ? (1.0 - (1.0 - base.g) / (2.0 * blend.g)) : (base.g / (2.0 * (1.0 - blend.g))),
                        blend.b < 0.5 ? (1.0 - (1.0 - base.b) / (2.0 * blend.b)) : (base.b / (2.0 * (1.0 - blend.b)))
                    );
                }
    
                vec3 blendLinearLight(vec3 base, vec3 blend) {
                    return base + 2.0 * blend - 1.0;
                }
    
                vec3 blendPinLight(vec3 base, vec3 blend) {
                    return vec3(
                        blend.r < 0.5 ? min(base.r, 2.0 * blend.r) : max(base.r, 2.0 * blend.r - 1.0),
                        blend.g < 0.5 ? min(base.g, 2.0 * blend.g) : max(base.g, 2.0 * blend.g - 1.0),
                        blend.b < 0.5 ? min(base.b, 2.0 * blend.b) : max(base.b, 2.0 * blend.b - 1.0)
                    );
                }
    
                vec3 blendHardMix(vec3 base, vec3 blend) {
                    return step(1.0, base + blend);
                }
    
                vec3 blendDifference(vec3 base, vec3 blend) {
                    return abs(base - blend);
                }
    
                vec3 blendExclusion(vec3 base, vec3 blend) {
                    return base + blend - 2.0 * base * blend;
                }
    
                vec3 blendDarken(vec3 base, vec3 blend) {
                    return min(base, blend);
                }
    
                vec3 blendLighten(vec3 base, vec3 blend) {
                    return max(base, blend);
                }
    
                vec3 blendSubtract(vec3 base, vec3 blend) {
                    return base - blend;
                }
    
                vec3 blendDivide(vec3 base, vec3 blend) {
                    return base / blend;
                }
    
                // -----------------------------
                // HSL Utility Functions
                // -----------------------------
    
                vec3 rgb2hsl(vec3 c) {
                    float maxc = max(max(c.r, c.g), c.b);
                    float minc = min(min(c.r, c.g), c.b);
                    float l = (maxc + minc) * 0.5;
    
                    float h = 0.0;
                    float s = 0.0;
    
                    if (maxc != minc) {
                        float d = maxc - minc;
                        s = l > 0.5 ? d / (2.0 - maxc - minc) : d / (maxc + minc);
    
                        if (maxc == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
                        else if (maxc == c.g) h = (c.b - c.r) / d + 2.0;
                        else h = (c.r - c.g) / d + 4.0;
    
                        h /= 6.0;
                    }
    
                    return vec3(h, s, l);
                }
    
                float hue2rgb(float p, float q, float t) {
                    if (t < 0.0) t += 1.0;
                    if (t > 1.0) t -= 1.0;
                    if (t < 1.0/6.0) return p + (q - p) * 6.0 * t;
                    if (t < 1.0/2.0) return q;
                    if (t < 2.0/3.0) return p + (q - p) * (2.0/3.0 - t) * 6.0;
                    return p;
                }
    
                vec3 hsl2rgb(vec3 hsl) {
                    float h = hsl.x;
                    float s = hsl.y;
                    float l = hsl.z;
    
                    float r, g, b;
    
                    if (s == 0.0) {
                        r = g = b = l;
                    } else {
                        float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
                        float p = 2.0 * l - q;
                        r = hue2rgb(p, q, h + 1.0/3.0);
                        g = hue2rgb(p, q, h);
                        b = hue2rgb(p, q, h - 1.0/3.0);
                    }
    
                    return vec3(r, g, b);
                }
    
                // -----------------------------
                // HSL Blend Modes
                // -----------------------------
    
                vec3 blendHue(vec3 base, vec3 blend) {
                    vec3 bHSL = rgb2hsl(base);
                    vec3 oHSL = rgb2hsl(blend);
                    return hsl2rgb(vec3(oHSL.x, bHSL.y, bHSL.z));
                }
    
                vec3 blendSaturation(vec3 base, vec3 blend) {
                    vec3 bHSL = rgb2hsl(base);
                    vec3 oHSL = rgb2hsl(blend);
                    return hsl2rgb(vec3(bHSL.x, oHSL.y, bHSL.z));
                }
    
                vec3 blendColor(vec3 base, vec3 blend) {
                    vec3 bHSL = rgb2hsl(base);
                    vec3 oHSL = rgb2hsl(blend);
                    return hsl2rgb(vec3(oHSL.x, oHSL.y, bHSL.z));
                }
    
                vec3 blendLuminosity(vec3 base, vec3 blend) {
                    vec3 bHSL = rgb2hsl(base);
                    vec3 oHSL = rgb2hsl(blend);
                    return hsl2rgb(vec3(bHSL.x, bHSL.y, oHSL.z));
                }
    
                // -----------------------------
                // Mode Selector
                // -----------------------------
    
                vec3 blendMode(vec3 base, vec3 blend, int mode) {
                    if (mode == 0) return blendMultiply(base, blend);
                    if (mode == 1) return blendScreen(base, blend);
                    if (mode == 2) return blendOverlay(base, blend);
                    if (mode == 3) return blendSoftLight(base, blend);
                    if (mode == 4) return blendHardLight(base, blend);
                    if (mode == 5) return blendColorDodge(base, blend);
                    if (mode == 6) return blendColorBurn(base, blend);
                    if (mode == 7) return blendLinearDodge(base, blend);
                    if (mode == 8) return blendLinearBurn(base, blend);
                    if (mode == 9) return blendVividLight(base, blend);
                    if (mode == 10) return blendLinearLight(base, blend);
                    if (mode == 11) return blendPinLight(base, blend);
                    if (mode == 12) return blendHardMix(base, blend);
                    if (mode == 13) return blendDifference(base, blend);
                    if (mode == 14) return blendExclusion(base, blend);
                    if (mode == 15) return blendDarken(base, blend);
                    if (mode == 16) return blendLighten(base, blend);
                    if (mode == 17) return blendSubtract(base, blend);
                    if (mode == 18) return blendDivide(base, blend);
                    if (mode == 19) return blendHue(base, blend);
                    if (mode == 20) return blendSaturation(base, blend);
                    if (mode == 21) return blendColor(base, blend);
                    if (mode == 22) return blendLuminosity(base, blend);
    
                    return base;
                }
    
                void main() {
                    vec4 base = texture2D(map, vUv);
                    vec3 blended = blendMode(base.rgb, overlay, mode);
                    vec3 finalColor = mix(base.rgb, blended, strength);
                    gl_FragColor = vec4(finalColor, base.a);
                }
            `
        });
        };

    // CASA CLIM ALIGNMENT — only the house, not its neighbours or the common scene.
    // All model variants reuse the *outer-shell* correction, so floors stay aligned.
    const CASA_CLIM_CENTER = { x: -6, z: -10.5 }; // camera's established world-space project anchor
    const casaClimShift = { x: 0, z: 0, ready: false };

    function alignCasaClim(root, assetPath, isVariant) {
        if (!/casaclim/i.test(assetPath)) return;

        if (!isVariant) {
            // Measure the complete outer shell AFTER the loader's 0.1 scale/position.
            root.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(root);
            if (bounds.isEmpty()) {
                casaClimShift.ready = false;
                console.warn('[Casa Clim] Could not calculate GLB bounds; no centering applied.');
                return;
            }
            const center = bounds.getCenter(new THREE.Vector3());
            casaClimShift.x = CASA_CLIM_CENTER.x - center.x;
            casaClimShift.z = CASA_CLIM_CENTER.z - center.z;
            casaClimShift.ready = true;
            console.info('[Casa Clim] Centered outer shell:', {
                originalCenter: { x: center.x, z: center.z },
                correction: { x: casaClimShift.x, z: casaClimShift.z }
            });
        }

        if (casaClimShift.ready) {
            root.position.x += casaClimShift.x;
            root.position.z += casaClimShift.z;
            root.updateMatrixWorld(true);
        }
    }

    // Section surfaces: small upward displacement in world-space units.
    const SECTION_PLANE_Y_OFFSET = 0.001;


    function applyProjectMaterials(root, material) {
        root.updateWorldMatrix(true, true);
        const sectionMeshes = [];

        root.traverse(child => {
            if (!child.isMesh) return;

            let object = child;
            let isSection = false;

            while (object && object !== root) {
                if (object.name.toLowerCase().includes('section')) {
                    isSection = true;
                    break;
                }
                object = object.parent;
            }

            child.material = isSection 
                ? materials.sectionPlane 
                : material;

            if (isSection) {
                const target = child.getWorldPosition(
                    new THREE.Vector3()
                );

                target.y += SECTION_PLANE_Y_OFFSET;
                sectionMeshes.push({ child, target });
            }
        });

        for (const { child, target } of sectionMeshes) {
            child.position.copy(
                child.parent.worldToLocal(target)
            );

            child.updateMatrix();
            child.updateWorldMatrix(false, false);
        }

        root.updateWorldMatrix(true, true);

        // ADD CAD CONTOUR LINES
        addContourLines(root);
    }


    // HOUSE MODEL ONLY: never remove pageLayout, other contexts or scene lights.
    // Shared projectLoadVersion ignores stale GLB responses after rapid clicks.
    function loadSelectedProject(scene, assetPath, material, isVariant) {
        const version = ++projectLoadVersion;
        gltfLoader.load(assetPath, gltf => {
            if (version !== projectLoadVersion) return;

            const root = gltf.scene;
            root.name = isVariant ? 'activeProjectVariant' : 'activeProjectBuilding';
            root.position.set(-5, 0, -10); // original -50 * .1, 0, -100 * .1
            root.scale.setScalar(0.1);
            alignCasaClim(root, assetPath, isVariant);
            applyProjectMaterials(root, material);

            // Replace only the previous main house; leave context and common scene intact.
            if (currentBuilding) scene.remove(currentBuilding);
            if (currentModel) scene.remove(currentModel);
            currentBuilding = isVariant ? null : root;
            currentModel = isVariant ? root : null;
            scene.add(root);

            // Next/Previous: context animates 0 -> original mesh scale + contour fade.
            // UP/DOWN variants keep the same context and do not replay it.
            if (!isVariant) contextManager?.selectFromProjectPath(assetPath);
        }, undefined, error => {
            if (version === projectLoadVersion) {
                console.error('[Scene] Failed to load project GLB:', assetPath, error);
            }
        });
    }

    function loadingBuilding(scene, light, building, material) {
        loadSelectedProject(scene, building, material, false);
    }

    function loadingModel(scene, light, model, material) {
        loadSelectedProject(scene, model, material, true);
    }

    function loadingLogo3D          (scene, light, model, material, animationModel){
        let scale  = .1;
        let scaleX = scale;
        let scaleY = scale;
        let scaleZ = scale;    
    
        gltfLoader.load(model, (gltf) => {
            currentLogo = gltf.scene;
            currentLogo.scale.set(.5, .5, .5);
            currentLogo.rotation.y = -Math.PI/4;
            applyLogoMaterials(currentLogo);
            scene.add(currentLogo);
            animationModel.play(currentLogo, gltf.animations);
        });
        };
    
    function loadingMaterial        (texturePaths){
            const diffuseMap      = textureLoader.load(texturePaths.diffuse);
            const roughnessMap    = textureLoader.load(texturePaths.roughness);
            const normalMap       = textureLoader.load(texturePaths.normal);
            const transmissionMap = textureLoader.load(texturePaths.transmission);
        
            diffuseMap.flipY      = false;
            diffuseMap.colorSpace = THREE.SRGBColorSpace;
            roughnessMap.flipY    = false;
            normalMap.flipY       = false;
            transmissionMap.flipY = false;
        
            const mat = new THREE.MeshStandardMaterial({
                map: diffuseMap,
                roughnessMap: roughnessMap,
                normalMap: normalMap,
                alphaMap: transmissionMap,
                transparent: true

            });
        
            mat.needsUpdate = true;
            return createUnlitMaterial(mat);
        };

    function loadingDisplay         (dom){
        const style = window.getComputedStyle(dom);
        if (style.display === "none") {dom.style.display = "flex";
        } else {dom.style.display = "none";}
        };

    function loadingPush            (element) {
        const indicator = document.createElement("div");
        document.body.appendChild(indicator);
    
        const children = Array.from(element.children);
    
        children.forEach(child => {
            child.classList.add("highlight-outline");
            child.style.outlineColor = "#c85356";
        });
    
        element.addEventListener("click", () => {
            children.forEach(child => {
                child.classList.remove("highlight-outline");
                child.style.outline = "none";
            });
    
            indicator.remove();
        }, { once: true });
        };

    function loadingExperience      (domBtn, data) {
        const expDetails = document.querySelector('#expDetails');
        if (!expDetails) return;
    
        // 1. Curăță containerul
        expDetails.style.display = 'flex';
        expDetails.innerHTML = '';
    
        // 2. Creează experiențele
        Object.keys(data).forEach((key, i) => {
            const exp = data[key];
    
            const index = i + 1;      // începe pe partea dreaptă
            const isOdd = index % 2 !== 0;
    
            const wrapper = document.createElement('div');
            wrapper.classList.add(`experience-${index}`);
            wrapper.classList.add(isOdd ? 'odd' : 'even');
    
            // geometry-up
            const geometryUp = document.createElement('div');
            geometryUp.classList.add('geometry-up');
            geometryUp.textContent = exp.years;
    
            // content
            const content = document.createElement('div');
            content.classList.add('content');
    
            const h3 = document.createElement('h3');
            h3.textContent = exp.title;
    
            const ul = document.createElement('ul');
            ul.classList.add('expDescription');
    
            exp.items.forEach(item => {
                const li = document.createElement('li');
                li.textContent = item;
                ul.appendChild(li);
            });
    
            content.appendChild(h3);
            content.appendChild(ul);
    
            // geometry-down
            const geometryDown = document.createElement('div');
            geometryDown.classList.add('geometry-down');
            geometryDown.textContent = exp.company;
    
            // pointCloud
            const pointCloud = document.createElement('div');
            pointCloud.classList.add('pointCloud');
    
            pointCloud.appendChild(document.createElement('div')).classList.add('biggerCloud');
            pointCloud.appendChild(document.createElement('div')).classList.add('bigCloud');
            pointCloud.appendChild(document.createElement('div')).classList.add('smallCloud');
    
            // asamblare finală
            wrapper.appendChild(geometryUp);
            wrapper.appendChild(content);
            wrapper.appendChild(geometryDown);
            wrapper.appendChild(pointCloud);
    
            expDetails.appendChild(wrapper);
        });
    
        // 3. Creează timeline EXACT ca în HTML-ul tău
        const timeline = document.createElement('div');
        timeline.classList.add('timeline');
    
        const mainPipe = document.createElement('div');
        mainPipe.classList.add('mainPipe');
    
        // creează EXACT 38 lineBreaks ca în exemplul tău
        for (let i = 0; i < 38; i++) {
            const lineBreak = document.createElement('div');
            lineBreak.classList.add('lineBreak');
            mainPipe.appendChild(lineBreak);
        }
    
        timeline.appendChild(mainPipe);
    
        // 4. Timeline este MEREU ultimul copil
        expDetails.appendChild(timeline);
        };

    function loadingAnimation       (element) {
        const initialRotation = gsap.getProperty(element, "rotation");
    
        gsap.to(element, {
            rotation: initialRotation + 5,
            duration: 0.08,
            ease: "power2.inOut",
            yoyo: true,
            repeat: 5,
            transformOrigin: "50% 50%",
            onComplete() {
                gsap.set(element, { rotation: initialRotation });
            }
        });
        };
        

    const loaders = {
        loadLogo:           loadingLogo3D,
        loadPage:           createLoadingPage,
        loadInfo:           loadingInformations,
        loadIndicator:      loadingIndicators,
        load3DText:         loading3DText,
        load2DText:         loading2DText,
        loadNeighboar:      loadingNeighbor,
        loadBuilding:       loadingBuilding,
        loadModel:          loadingModel,
        loadMaterial:       loadingMaterial,
        loadPress:          loadingPressIndicator,
        loadDisplay:        loadingDisplay,
        loadScroll:         loadingScroll,
        loadPush:           loadingPush,
        loadVersion:        loadingVersion,
        loadExperience:     loadingExperience,
        loadAnimation:      loadingAnimation,
        preventReload:      preventReload,
        hideScollIndicator: hideScollIndicator
    };

    export { loaders }

