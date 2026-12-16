A Log format
fields, order and separator (pipe,CSV with header,JSON lines…)

First The file name is ...
2 Separator : Pipe (`|`)
3 order :`time|epoch|cpu_pct|mem_pct|disk_free_pct|load1|temp_c|open_files`
Exampel from cpu.csv : 22:26:16 | 1796847976 | 0 | 8 | 99 | 0.04 | NA | 918
Interval (`N`) : `5` seconds.

B Thresholds
from stress diary: 

1 Happy : default 
2 Tired : cpu_pct > 20 OR load1 > 1.5
3 Hungry : disk_free_pct < 15
4 Feverish : open_files > 1200 OR mem_pct > 75
5 Scared : Any (guard-dog) alert 
6 Worried : (Brain) Predicts threshold with in 30 min
7 Sleeping : cpu_pct <10 FOR 5 min = 60N

Mood priority (if several are true at once):
 
1. Scared (security event)
2. Feverish
3. Hungry
4. Tired
5. Worried (brain prediction)
6. Sleeping
7. Happy (default)
 
A security problem matters more than performance, and Worried is only a warning, so any real problem beats it.

C Personality
name, the way it talks and habit

OUR PET NAME IS : Jeff The Land Shark
When Jeff is happy, he jumps and dance and sing a song . 
When he is tired, he lay on his back catching his breath and make a sound . 
When Jeff is hungry hey jumps and eat a fish. 
When he feels feverish he moves around on a Leash and make noises .
When he is worried he stands on his little feet And put his hands on his head . 
When he is sleepy he goes under the bed with his eye mask .
When Jeff is scared he jumps and Trembles in fear and make a scared sound


D Extra metric

open files for WSL/VM (Virtual Machine)



 E Report style
 
**Layout:**
 
1. Jeff area (top left, large): Jeff  the Land Shark appears according to his current mood.
2. Chart box (top right): one chart of the last hour. It changes depending on the selected card (see below).
3. Metric cards (middle row, 6 cards): CPU, Memory, Disk, Load average, Temp, Files (`open_files`). Each card shows the current value, plus the min / avg / max of the last hour.
4. error_log (bottom left, wide): the last 7 alerts, newest first, with time, mood and the metric that triggered it.
5. Prediction box (bottom right): "Prediction in the next 30 min", the brain's prediction plus its reason.
 
Interactive chart (click a card):
 
- Clicking a metric card switches the chart box to that metric's chart for the last hour. Example: click the CPU card and the chart shows CPU %.
- One chart per card: CPU %, Memory %, Disk free %, Load average, Temp, Open files.
- The selected card gets a highlighted border so the user knows which chart is showing.
- Default when the page opens: the CPU chart.
- Each chart draws that metric's threshold as a horizontal line.
 
Table: a table of mood changes in the last hour (time, old mood, new mood, reason), shown under the chart or in the report page.

![UI design](evidence\images\design.jpeg)

Style: 
