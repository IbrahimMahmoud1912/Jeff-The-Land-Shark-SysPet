
# Jeff-The-Land-Shark-SysPet
This is a project made by youssef shaher , aly eldeen ahmed and ibrahim mahmoud


we wanted to make a friendly task manager as the original one is only numbers and procceses 
so we made a task mangaer with a creature like "Jeff the land shark" but due to copy rights 
so we changed its look into a stickman with shark head and a tail with a samll fin at the end
and named it "Dune the sand shark".


first to run the project you enter the directory then run this command "bash run_all.sh"
this will run the (collector/collector.sh , brain/brain.sh , guard/guard.sh) 


The collector keeps appending rows to data/history.csv (timestamp, epoch time, CPU, memory, free disk, load, temp, open files)
and every 15 seconds brain.sh cleans out stray \r characters, blank lines, and headers before doing any math
from there, it uses quick awk linear regression over the last 2 and 10 minutes to separate right-now problems 
from approaching ones so if a metric is already past its line, Jeff reacts (Tired, Hungry, Feverish)
and if a trend looks like it'll cross within 30 minutes he gets Worried early
Finally, it swaps in fresh data/prediction.json and report.html files via
.tmp + mv so the dashboard never reads a half-written file


brain/ — where brain.sh lives
web/ — the frontend dashboard
data/ — generated logs and JSON (created automatically)
report.html — the generated health snapshot
DESIGN.md — deeper notes if someone wants the architecture details

