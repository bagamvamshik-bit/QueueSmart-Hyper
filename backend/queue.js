function estimate(ahead, active, minutes=5, counters=2) {
 return Math.floor((ahead+active)/counters)*minutes;
}
module.exports={estimate};
