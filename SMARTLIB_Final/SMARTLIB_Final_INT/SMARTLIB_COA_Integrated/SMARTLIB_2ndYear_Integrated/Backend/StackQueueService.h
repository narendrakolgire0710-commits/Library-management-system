#ifndef STACK_QUEUE_SERVICE_H
#define STACK_QUEUE_SERVICE_H


#include <string>

namespace StackQueueService
{
    bool handles(const std::string& request);
    std::string handle(const std::string& request);
}

#endif
