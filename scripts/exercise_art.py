"""Original FitDillo exercise icons. Python 3, OpenCV and NumPy."""
import math
import re
import sys
from pathlib import Path
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'exercises'
FEATURE = ROOT / 'src/features/exercises'
IDS = re.findall(r"^    id: '([a-z_]+)'", (FEATURE/'seed/starterExercises.ts').read_text(encoding='utf8'), re.M)
# RGB, 100-unit drawing grid. The back arm and leg are lighter for depth.
INK = (15, 49, 44)
BACK = (88, 132, 118)
SHIRT = (31, 125, 90)
GOLD = (255, 191, 61)
EDGE = (181, 211, 197)
PAPER = (234, 243, 235)
S = 4
N = 100*S
cv.setNumThreads(1)


def vec(p):
    return np.array(p, dtype=float)


def xy(p):
    return tuple(np.rint(vec(p)*S).astype(int))


def mix(a,b,t):
    return vec(a)*(1-t)+vec(b)*t


def arc(origin, r, degrees):
    a = math.radians(degrees)
    return vec(origin)+r*vec((math.cos(a), math.sin(a)))


def joint(a, b, sign, length=16):
    # Equal-length two-link inverse kinematics.
    delta = vec(b)-vec(a)
    d = np.linalg.norm(delta)
    return mix(a,b,.5)+sign*vec((-delta[1],delta[0]))*math.sqrt(max(0,length**2-d*d/4))/max(.1,d)


def frame(key, step):
    phase = 2*math.pi*step
    t = (1-math.cos(phase))*.5
    im = np.full((N,N,3),PAPER,np.uint8)

    def dot(p,r,c):
        cv.circle(im,xy(p),int(r*S),c,-1,cv.LINE_AA)

    def line(a,b,c=INK,w=4):
        cv.line(im,xy(a),xy(b),c,round(w*S),cv.LINE_AA)

    def limb(a,b,c,color):
        line(a,b,color,6)
        line(b,c,color,4.6)

    def weight(p, r=5):
        dot(p,r,INK)
        dot(p,r*.68,GOLD)
        dot(p,r*.21,INK)

    def bench(a,b):
        for p in (a,b):
            line(p,(p[0],90),BACK,3)
        line(a,b,INK,5)

    def person(sh,hip,knee,foot,elbow,hand,head=None,farleg=None,fararm=None):
        if head is None:
            head = vec(sh)+(vec(sh)-vec(hip))*11/max(1,np.linalg.norm(vec(sh)-vec(hip)))
        if farleg is not None:
            limb(hip,*farleg,BACK)
        if fararm is not None:
            limb(sh,*fararm,BACK)
        line(head,sh,INK,4)
        dot(head,6,INK)
        line(hip,sh,SHIRT,12)
        line(sh,mix(sh,hip,.32),SHIRT,15)
        limb(hip,knee,foot,INK)
        line(hip,mix(hip,knee,.52),INK,9)
        limb(sh,elbow,hand,INK)
        dot(sh,3.8,GOLD)

    cv.ellipse(im,xy((50,92)),xy((38,2)),0,0,360,EDGE,-1,cv.LINE_AA)
    line((7,91),(93,91),EDGE,1)
    if key in ('push_up','close_grip_push_up','forearm_plank','mountain_climber','pike_push_up','downward_dog','side_plank'):
        floor = (10,87)
        sh = (72,56+21*t)
        hip = mix(floor,sh,.59)
        wrist = (72,88)
        if key in ('downward_dog','pike_push_up'):
            hip = (44,33+2*t)
            sh = (65+6*t,55+(14*t if key=='pike_push_up' else 0))
            wrist = (85,88)
        if key in ('forearm_plank','side_plank'):
            sh=(72,70)
            hip=mix(floor,sh,.59)
            wrist = (88,88)
        if key=='mountain_climber':
            sh=(72,56)
            hip=mix(floor,sh,.59)
        elbow = (72,88) if key.endswith('plank') else joint(sh,wrist,1,16)
        knee = mix(floor,hip,.5)
        leg = arm = None
        if key=='side_plank':
            arm=((72,54),(72,38))
        if key=='mountain_climber':
            leg=(mix((59,78),knee,t),mix((41,84),floor,t))
            knee=mix(knee,(59,78),t)
            floor=mix(floor,(41,84),t)
        person(sh,hip,knee,floor,elbow,wrist,fararm=arm,farleg=leg)
    elif key in ('barbell_bench_press','dumbbell_bench_press','incline_barbell_bench_press','incline_dumbbell_press','dumbbell_fly','skull_crusher'):
        incline='incline' in key
        sh=(34,41 if incline else 58)
        hip=(58,59)
        bench((22,66),(67,66))
        if incline:
            line((21,40),(57,66),BACK,5)
        wrist=mix((34,sh[1]-32),(41,sh[1]-10),t)
        elbow=joint(sh,wrist,-1)
        if key=='skull_crusher':
            elbow=(31,42)
            wrist=arc(elbow,16,-95-78*t)
        if key=='dumbbell_fly':
            elbow=arc(sh,15,-90-68*t)
            wrist=arc(elbow,15,-90-53*t)
        person(sh,hip,(79,64),(84,88),elbow,wrist)
        weight(wrist,8 if 'barbell' in key else 5)
    elif key in ('overhead_press','dumbbell_shoulder_press','lateral_raise','rear_delt_fly','cable_crossover','jump_rope','lat_pulldown','pull_up','chin_up','assisted_pull_up','dead_hang','hanging_knee_raise','dip'):
        sh=(50,41)
        hip=(50,60)
        wrist=(76-13*t,29-18*t)
        elbow=(77-9*t,44-18*t)
        knee=(60,74)
        foot=(64,88)
        loaded=key in ('overhead_press','dumbbell_shoulder_press','lateral_raise','rear_delt_fly')
        if key in ('lateral_raise','rear_delt_fly','jump_rope'):
            sh=(50,32)
            hip=(50,56)
            elbow=arc((58,32),15,78-81*t)
            wrist=arc(elbow,15,82-74*t)
            if key=='rear_delt_fly':
                sh=(50,39)
                elbow[1]+=7
                wrist[1]+=7
            if key=='jump_rope':
                sh=(50,31-7*t)
                hip=(50,55-7*t)
                knee=(54,71-7*t)
                foot=(54,88-7*t)
                elbow=(63,45-7*t)
                wrist=(74,52-7*t)
                cv.ellipse(im,xy((50,wrist[1])),xy((25,39)),0,0,180,BACK,5,cv.LINE_AA)
        elif key=='cable_crossover':
            elbow=(74-9*t,40+6*t)
            wrist=(86-34*t,47+4*t)
            for sign in (1,-1):
                x=50+sign*45
                line((x,22),(x,90),BACK,3)
                line((x,22),(50+sign*(wrist[0]-50),wrist[1]),INK,1)
        elif key=='lat_pulldown':
            bench((32,67),(68,67))
            wrist=(78,15+28*t)
            elbow=joint((57,41),wrist,-1,17)
            line((19,wrist[1]),(81,wrist[1]),INK,3)
            line((50,0),(50,wrist[1]),BACK,2)
        elif key=='dip':
            sh=(50,24+18*t)
            hip=(50,47+18*t)
            knee=(56,65+18*t)
            foot=(64,77+10*t)
            wrist=(67,55)
            elbow=joint((57,sh[1]),wrist,-1,16)
            for x in (33,67):
                line((x,55),(x,90),BACK,4)
        elif not loaded and key not in ('jump_rope','cable_crossover'):
            y=36 if key in ('dead_hang','hanging_knee_raise') else 36-22*t
            sh=(50,y)
            hip=(50,y+21)
            knee=(55,y+36)
            foot=(56,y+51)
            if key=='hanging_knee_raise':
                knee=(60,y+36-22*t)
                foot=(61,y+51-22*t)
            wrist=(66 if key=='chin_up' else 75,9)
            elbow=joint((57,y),wrist,1,16)
            line((15,9),(85,9),INK,3)
            if key=='assisted_pull_up':
                line((56,9),foot,SHIRT,2)
        mirror=lambda p:(100-p[0],p[1])
        limb(hip,knee,foot,INK)
        limb(hip,mirror(knee),mirror(foot),INK)
        line(hip,sh,SHIRT,14)
        line((42,sh[1]),(58,sh[1]),SHIRT,10)
        dot((50,sh[1]-12),6,INK)
        for x,e,w in ((42,mirror(elbow),mirror(wrist)),(58,elbow,wrist)):
            limb((x,sh[1]),e,w,INK)
            if loaded:
                weight(w)
            else:
                dot(w,3,GOLD)
        if key=='overhead_press':
            line(mirror(wrist),wrist,INK,2)
    elif key in ('barbell_curl','dumbbell_curl','hammer_curl','triceps_pushdown','overhead_triceps_extension','calf_raise','face_pull'):
        y=33-6*t if key=='calf_raise' else 33
        sh=(44,y)
        hip=(44,y+23)
        elbow=(46,y+16)
        wrist=arc(elbow,16,75-145*t)
        if key=='triceps_pushdown':
            wrist=arc(elbow,16,-12+94*t)
            line((85,6),wrist,BACK,2)
        if key=='overhead_triceps_extension':
            sh=(44,40)
            elbow=(40,24)
            wrist=arc(elbow,16,-90-134*t)
        if key=='face_pull':
            wrist=(75-25*t,29-6*t)
            elbow=(60-22*t,34+t)
            line((94,19),wrist,BACK,2)
        if key=='calf_raise':
            wrist=(51,y+31)
            line((46,y+55),(55,88),INK,5)
        person(sh,hip,(45,y+39),(46,y+55),elbow,wrist)
        if key=='hammer_curl':
            line((wrist[0],wrist[1]-5),(wrist[0],wrist[1]+5),GOLD,6)
        elif key!='calf_raise':
            weight(wrist,7 if key=='barbell_curl' else 4.5)
    elif key in ('bodyweight_squat','barbell_back_squat','front_squat','goblet_squat','deadlift','romanian_deadlift','dumbbell_romanian_deadlift','kettlebell_swing','barbell_row','dumbbell_row'):
        row=key.endswith('_row')
        hinge=row or 'deadlift' in key or key=='kettlebell_swing'
        v=1 if row else t
        hip=mix((45,51),(30,57 if hinge and key!='deadlift' else 70),v)
        foot=(45,88)
        knee=joint(hip,foot,-1,20)
        sh=arc(hip,25,-90+v*(69 if hinge else 30))
        elbow=arc(sh,15,67-51*t)
        wrist=arc(elbow,15,63-59*t)
        if key=='goblet_squat':
            wrist=sh+(10,3)
            elbow=sh+(5,15)
        if key in ('front_squat','barbell_back_squat'):
            wrist=sh+((7,0) if key=='front_squat' else (-4,-3))
            elbow=sh+((15,1) if key=='front_squat' else (-8,11))
        if hinge:
            wrist=sh+(0,30)
            if key=='deadlift':
                wrist=mix((51,56),(51,81),t)
            if row:
                wrist=mix(sh+(0,31),sh+(-9,10),t)
            if key=='kettlebell_swing':
                wrist=arc(sh,31,3+111*t)
            elbow=joint(sh,wrist,1,16)
        person(sh,hip,knee,foot,elbow,wrist)
        if key!='bodyweight_squat':
            weight(wrist,9 if key in ('deadlift','barbell_back_squat','front_squat','barbell_row','romanian_deadlift') else 5)
    elif key in ('ring_row','inverted_row','seated_cable_row','rowing_machine'):
        if key in ('ring_row','inverted_row'):
            wrist=(34,28)
            sh=mix((30,59),(32,39),t)
            foot=(86,87)
            hip=mix(sh,foot,.42)
            knee=mix(hip,foot,.5)
            if key=='ring_row':
                line((34,4),(34,21),BACK,3)
                dot((34,23),6,INK)
                dot((34,23),3,PAPER)
            else:
                line((34,26),(34,89),BACK,3)
                line((24,27),(46,27),INK,4)
        else:
            line((10,80),(90,80),BACK,4)
            foot=(79,77)
            hip=vec((44-18*t if key=='rowing_machine' else 31,69))
            knee=joint(hip,foot,-1,27)
            sh=mix(hip+(8,-25),hip+(-7,-25),t)
            wrist=sh+mix((31,3),(9,9),t)
            line(wrist,(94,56),BACK,2)
            line(hip+(-6,6),hip+(7,6),INK,4)
        person(sh,hip,knee,foot,joint(sh,wrist, -1 if key in ('ring_row','inverted_row') else 1),wrist)
        dot(wrist,3,GOLD)
    elif key in ('reverse_lunge','walking_lunge','bulgarian_split_squat','step_up','hip_flexor_stretch'):
        stepup=key=='step_up'
        split=key=='bulgarian_split_squat'
        if split:
            bench((7,66),(24,66))
        if stepup:
            bench((49,69),(82,69))
        v=.96 if key=='hip_flexor_stretch' else t
        hip=(47,51+18*v)
        foot=(66,88)
        back=(17 if split else 42-33*v,64 if split else 88)
        if key=='walking_lunge':
            foot=(49+24*v,88)
            back=(38-23*v,88)
        if stepup:
            hip=(43+19*t,55-23*t)
            foot=(65,66)
            back=(28+26*t,88-22*t)
        sh=vec(hip)+(4,-25)
        person(sh,hip,joint(hip,foot,-1,22 if not stepup else 19),foot,sh+(0,15),sh+(10,2),
               farleg=(joint(hip,back,-1,20),back))
    elif key in ('leg_curl','leg_extension','leg_press'):
        if key=='leg_curl':
            bench((12,58),(71,58))
            foot=arc((70,52),23,12-104*t)
            person((30,51),(54,51),(70,52),foot,(28,66),(15,59))
        elif key=='leg_extension':
            bench((29,66),(61,66))
            foot=arc((61,58),26,90-88*t)
            person((34,32),(36,58),(61,58),foot,(31,47),(39,65))
        else:
            line((9,53),(27,82),BACK,7)
            foot=mix((57,52),(79,31),t)
            line(foot+(-7,-9),foot+(7,9),BACK,6)
            hip=(33,77)
            person((19,56),hip,joint(hip,foot,-1,33),foot,(17,71),(31,82))
        weight(foot,5)
    elif key in ('hip_thrust','glute_bridge','crunch','lying_leg_raise','dead_bug','hollow_hold','russian_twist'):
        sh=(27,81)
        hip=(52,82)
        knee=(68,60)
        foot=(82,88)
        elbow=(41,85)
        hand=(55,87)
        leg=arm=None
        if key in ('hip_thrust','glute_bridge'):
            if key=='hip_thrust':
                bench((9,64),(34,64))
                sh=(27,57)
                hip=mix((46,78),(53,58),t)
                knee=(78,59)
                hand=hip
                elbow=mix(sh,hip,.5)+(1,-8)
            else:
                hip=mix((52,82),(50,69),t)
        if key in ('crunch','russian_twist'):
            sh=arc(hip,26,188+32*t if key=='crunch' else 226)
            elbow=sh+(10,9)
            hand=sh+(23,3) if key=='crunch' else mix(sh+(-3,14),sh+(26,11),t)
        if key in ('lying_leg_raise','hollow_hold'):
            if key=='hollow_hold':
                sh=(31,70)
                elbow=(19,60)
                hand=(8,52)
            foot=arc(hip,42,-12- (74*t if key=='lying_leg_raise' else 8))
            knee=mix(foot,hip,.5)
        if key=='dead_bug':
            knee=mix((52,60),(72,78),t)
            foot=mix((73,60),(92,79),t)
            elbow=arc(sh,15,-90-76*(1-t))
            hand=arc(sh,29,-90-76*(1-t))
            arm=(arc(sh,15,-90-76*t),arc(sh,29,-90-76*t))
            leg=(mix((72,78),(52,60),t),mix((92,79),(73,60),t))
        person(sh,hip,knee,foot,elbow,hand,farleg=leg,fararm=arm)
        if key=='hip_thrust':
            weight(hip,10)
    elif key in ('cat_cow','childs_pose','ab_wheel_rollout'):
        knee=(31,87)
        foot=(12,87)
        hip=(31,63)
        sh=(60,63)
        hand=(60,88)
        if key=='childs_pose':
            hip=(19,77)
            sh=(48,81)
            hand=(80,88)
        if key=='ab_wheel_rollout':
            hip=mix(hip,(48,74),t)
            sh=mix((51,53),(72,64),t)
            hand=mix((51,82),(93,82),t)
        person(sh,hip,knee,foot,mix(sh,hand,.5),hand,head=vec(sh)+(11,4+6*t))
        if key=='cat_cow':
            dot((45,64),14,PAPER)
            for p in range(26):
                dot((34+p,63+(5-12*t)*math.sin(math.pi*p/25)),5.8,SHIRT)
            dot(sh,3.7,GOLD)
        if key=='ab_wheel_rollout':
            weight(hand,7)
    elif key in ('cycling','stationary_bike'):
        for x in (22,78):
            dot((x,73),17,BACK)
            dot((x,73),14,PAPER)
        for a,b in [((22,73),(37,53)),((37,53),(50,73)),((50,73),(68,48)),((68,48),(78,73)),((22,73),(50,73))]:
            line(a,b,BACK,3)
        hip=(36,48)
        sh=(56,30)
        foot=arc((50,73),9,step*360)
        other=arc((50,73),9,step*360+180)
        line(foot,other,GOLD,3)
        person(sh,hip,joint(hip,foot,-1,19),foot,(65,42),(75,42),farleg=(joint(hip,other,-1,19),other))
    elif key in ('running','walking','treadmill_run'):
        walk=key=='walking'
        hip=vec((47,52-3*abs(math.sin(phase))))
        sh=hip+(3 if walk else 8,-25)
        def stride(a):
            knee=arc(hip,18,84-(24 if walk else 45)*math.cos(a))
            foot=arc(knee,18,98-21*math.cos(a)+(14 if walk else 58)*max(0,math.sin(a)))
            elbow=arc(sh,14,90+34*math.cos(a))
            hand=arc(elbow,14,(55 if walk else 0)+35*math.cos(a))
            return (knee,foot),(elbow,hand)
        if key=='treadmill_run':
            line((12,91),(89,91),INK,4)
            line((88,91),(88,33),BACK,3)
            line((80,35),(92,31),INK,4)
        leg,arm=stride(phase)
        person(sh,hip,*leg,*arm,None,*stride(phase+math.pi))
    elif key in ('wall_push_up','incline_push_up','knee_push_up'):
        if key=='wall_push_up':
            line((82,7),(82,90),BACK,3)
            foot=(33,88)
            sh=arc(foot,60,-74+17*t)
            hip=mix(foot,sh,.61)
            knee=mix(foot,hip,.5)
            wrist=(79,32)
        elif key=='incline_push_up':
            bench((61,64),(91,64))
            foot=(9,88)
            sh=arc(foot,73,-48+18*t)
            hip=mix(foot,sh,.60)
            knee=mix(foot,hip,.5)
            wrist=(71,60)
        else:
            foot=(10,84)
            knee=(30,88)
            sh=arc(knee,48,-41+27*t)
            hip=mix(knee,sh,.43)
            wrist=(66,88)
        person(sh,hip,knee,foot,joint(sh,wrist,1),wrist)
    elif key=='wall_sit':
        line((25,6),(25,90),BACK,4)
        sh=(35,37)
        person(sh,(35,64),(60,64),(61,88),(50,37),(66,37))
    elif key in ('jumping_jack','band_pull_apart','dumbbell_shrug'):
        spread=22*t if key=='jumping_jack' else 0
        hip=(50,53+spread*.19)
        sh=(50,29+spread*.19)
        lift=5*t if key=='dumbbell_shrug' else 0
        line(hip,sh,SHIRT,15)
        dot((50,sh[1]-12),6,INK)
        for sign in (-1,1):
            leg=(50+sign*4,hip[1])
            foot=(50+sign*(6+spread),88)
            limb(leg,mix(leg,foot,.5),foot,INK)
            shoulder=(50+sign*10,sh[1]-lift)
            line(sh,shoulder,SHIRT,9)
            if key=='band_pull_apart':
                hand=(50+sign*(10+29*t),32)
                elbow=(50+sign*(12+13*t),36-3*t)
            else:
                angle=76-121*t if key=='jumping_jack' else 80
                hand=arc(shoulder,30,angle if sign==1 else 180-angle)
                elbow=mix(shoulder,hand,.5)
            limb(shoulder,elbow,hand,INK)
            if key=='dumbbell_shrug':
                weight(hand,5)
            else:
                dot(hand,3,GOLD)
        if key=='band_pull_apart':
            line((100-hand[0],32),hand,GOLD,2)
    elif key in ('dumbbell_front_raise','cable_curl'):
        sh=(40,29)
        if key=='cable_curl':
            elbow=(42,45)
            hand=arc(elbow,16,61-126*t)
            line((86,10),(86,88),BACK,4)
            line((76,86),(94,86),INK,4)
            line(hand,(82,81),BACK,2)
            weight((82,81),5)
            line((hand[0]-4,hand[1]),(hand[0]+4,hand[1]),GOLD,4)
        else:
            hand=arc(sh,31,74-74*t)
            elbow=joint(sh,hand,1,15.6)
        person(sh,(40,52),(41,70),(40,88),elbow,hand)
        if key=='dumbbell_front_raise':
            weight(hand)
    elif key=='standing_march':
        def march(side):
            lift=max(0,side*math.sin(phase))
            knee=arc((46,52),18,90-85*lift)
            elbow=arc((46,29),15,90+42*side*math.sin(phase))
            return (knee,knee+(0,18)),(elbow,arc(elbow,14,30+45*side*math.sin(phase)))
        leg,arm=march(1)
        person((46,29),(46,52),*leg,*arm,farleg=march(-1)[0],fararm=march(-1)[1])
    elif key=='bodyweight_good_morning':
        hip=(49-11*t,51+4*t)
        sh=arc(hip,26,-90+61*t)
        person(sh,hip,joint(hip,(49,88),-1,19),(49,88),arc(sh,15,66-43*t),sh+(5,2))
    elif key=='standing_leg_curl':
        line((82,12),(82,90),BACK,3)
        person((51,29),(51,52),(51,70),arc((51,70),18,90+96*t),(66,34),(80,33),farleg=((55,70),(55,88)))
    elif key=='high_plank':
        sh=(71,56)
        person(sh,(47,69),(29,78),(11,87),(71,72),(71,88))
        cv.circle(im,xy(sh),int((5+4*t)*S),GOLD,4,cv.LINE_AA)
    elif key=='bird_dog':
        sh=(62,60)
        hip=(36,60)
        hand=arc(sh,28,90-90*t)
        foot=arc(hip,27,125+55*t)
        person(sh,hip,(36,88),(20,88),mix(sh,hand,.5),hand,
               farleg=(joint(hip,foot,-1,13.5+4*(1-t)),foot),fararm=((62,74),(62,88)))
    elif key=='burpee':
        # Standing, crouch, extended plank, crouch and jump.
        poses=[
          [(53,27),(48,52),(54,70),(48,88),(55,42),(59,57)],
          [(67,57),(42,70),(63,70),(48,88),(70,72),(71,88)],
          [(71,56),(47,69),(29,78),(11,87),(71,72),(71,88)],
          [(67,57),(42,70),(63,70),(48,88),(70,72),(71,88)],
          [(51,34),(50,56),(56,71),(49,88),(66,29),(74,18)],
          [(50,32),(50,54),(50,68),(50,83),(58,20),(63,7)],
          [(53,27),(48,52),(54,70),(48,88),(55,42),(59,57)]]
        k=min(5,int(step*6))
        person(*mix(poses[k],poses[k+1],step*6-k))
    else:
        raise ValueError(key)
    if key in ('wall_sit','dead_hang','hollow_hold','forearm_plank','side_plank','childs_pose','hip_flexor_stretch'):
        # A quiet pulse distinguishes a steady hold from a frozen player.
        cv.circle(im,xy(sh),int((5+4*t)*S),GOLD,4,cv.LINE_AA)
    return im


def export():
    missing_only = '--missing' in sys.argv
    preview = '--preview' in sys.argv
    OUT.mkdir(exist_ok=True, parents=True)
    assert IDS and len(IDS)==len(set(IDS))
    icons=[]
    entries=[]
    for key in IDS:
        poster=frame(key,.34 if key not in ('walking','running','treadmill_run') else 0)
        icons.append(cv.resize(poster,(110,110)))
        if not preview and (not missing_only or not (OUT/(key+'.png')).exists()):
            cv.imwrite(str(OUT/(key+'.png')),cv.cvtColor(cv.resize(poster,(160,160),interpolation=cv.INTER_AREA),cv.COLOR_RGB2BGR))
        entries.append(f"  {key}: {{\n    icon: require('../../../assets/exercises/{key}.png'),\n  }},")
    while len(icons)%9:
        icons.append(np.full_like(icons[0],PAPER))
    sheet=np.vstack([np.hstack(icons[i:i+9]) for i in range(0,len(icons),9)])
    (ROOT/'tmp').mkdir(exist_ok=True)
    cv.imwrite(str(ROOT/'tmp/exercise-sheet.png'),cv.cvtColor(sheet,cv.COLOR_RGB2BGR))
    if not preview:
        (FEATURE/'motionAssets.ts').write_text('// Generated by scripts/exercise_art.py. Metro requires static paths.\nexport const motionAssets: Record<string, { icon: number }> = {\n'+'\n'.join(entries)+'\n};\n',encoding='utf8')


if __name__=='__main__':
    export()
