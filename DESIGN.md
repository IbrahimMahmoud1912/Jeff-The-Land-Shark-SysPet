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
7 Sleeping : cpu_pct <1.0 FOR 5 min = 60N

C Personality
name, the way it talks and habit

OUR PET NAME IS : Jeff The Land Shark
When Jeff is happy, he jumps and dance and sing a song . 
When he is tired, he lay on his back catching his breath and make a sound . 
When Jeff is hungry hey jumps and eat a fish. 
When he feels feverish he moves around on a Leash and make noises .
When he is worried he stands on his little feet And but his hands on his head . 
When he is sleepy he goes under the bed with his eye mask .


D Extra metric

zombie processes, open files, users, USB devices

E Report style

